import 'server-only';

import { randomUUID } from 'node:crypto';
import { eq, inArray, or, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import { mediaAssets, projects, storageCleanupJobs } from '@/db/schema';
import { getUTApi } from '@/lib/storage/uploadthing';
import {
  CLEANUP_LOCK_TIMEOUT_MS,
  CLEANUP_MAX_ATTEMPTS,
  clampCleanupBatchSize,
  evaluateCleanupJobOutcome,
  isProviderKeyStillReferenced,
} from '@/lib/storage/cleanupWorkerLogic';

export interface CleanupWorkerRunResult {
  workerId: string;
  claimed: number;
  completed: number;
  skippedReferenced: number;
  retried: number;
  failed: number;
  recoveredStaleLocks: number;
  storageConfigured: boolean;
}

type ClaimedCleanupRow = {
  id: string;
  owner_id: string;
  provider_file_key: string;
  attempts: number;
};

/**
 * Processes bounded batches of `storage_cleanup_jobs` safely:
 * 1. Recovers abandoned `processing` locks older than 15 minutes.
 * 2. Atomically claims eligible `pending` jobs using `FOR UPDATE SKIP LOCKED`.
 * 3. Verifies each provider key is NOT referenced by any active `media_assets` or `projects`.
 * 4. Deletes unreferenced keys idempotently via Uploadthing UTApi.
 * 5. Marks `completed`, schedules exponential backoff `next_retry_at`, or marks `failed` after max attempts.
 */
export async function runStorageCleanupBatch(options?: {
  batchSize?: number;
  workerId?: string;
}): Promise<CleanupWorkerRunResult> {
  const db = getDb();
  if (!db) {
    throw new Error('DATABASE_UNAVAILABLE');
  }

  const workerId = options?.workerId ?? `worker-${randomUUID().slice(0, 12)}`;
  const batchSize = clampCleanupBatchSize(options?.batchSize);
  const now = new Date();
  const staleCutoff = new Date(now.getTime() - CLEANUP_LOCK_TIMEOUT_MS);

  // 1. Recover abandoned processing locks
  const recoveredRows = await db.execute<{ id: string }>(sql`
    UPDATE storage_cleanup_jobs
    SET status = 'pending',
        locked_at = NULL,
        locked_by = NULL,
        updated_at = ${now}
    WHERE status = 'processing'
      AND locked_at IS NOT NULL
      AND locked_at < ${staleCutoff}
    RETURNING id
  `);
  const recoveredStaleLocks = recoveredRows.rows.length;

  const utapi = getUTApi();
  if (!utapi) {
    return {
      workerId,
      claimed: 0,
      completed: 0,
      skippedReferenced: 0,
      retried: 0,
      failed: 0,
      recoveredStaleLocks,
      storageConfigured: false,
    };
  }

  // 2. Atomically claim a bounded batch preventing concurrent worker overlap
  const claimedResult = await db.execute<ClaimedCleanupRow>(sql`
    WITH candidate AS (
      SELECT id
      FROM storage_cleanup_jobs
      WHERE status = 'pending'
        AND attempts < ${CLEANUP_MAX_ATTEMPTS}
        AND (next_retry_at IS NULL OR next_retry_at <= ${now})
      ORDER BY COALESCE(next_retry_at, created_at) ASC
      LIMIT ${batchSize}
      FOR UPDATE SKIP LOCKED
    )
    UPDATE storage_cleanup_jobs AS j
    SET status = 'processing',
        locked_at = ${now},
        locked_by = ${workerId},
        updated_at = ${now}
    FROM candidate
    WHERE j.id = candidate.id
    RETURNING j.id, j.owner_id, j.provider_file_key, j.attempts
  `);

  const claimed = claimedResult.rows;
  if (claimed.length === 0) {
    return {
      workerId,
      claimed: 0,
      completed: 0,
      skippedReferenced: 0,
      retried: 0,
      failed: 0,
      recoveredStaleLocks,
      storageConfigured: true,
    };
  }

  // 3. Batch-verify active references in media_assets (and projects referencing those assets)
  const candidateKeys = claimed.map((row) => row.provider_file_key);
  const matchingAssets = await db
    .select({
      id: mediaAssets.id,
      providerFileKey: mediaAssets.providerFileKey,
      previewFileKey: mediaAssets.previewFileKey,
    })
    .from(mediaAssets)
    .where(
      or(
        inArray(mediaAssets.providerFileKey, candidateKeys),
        inArray(mediaAssets.previewFileKey, candidateKeys)
      )
    );

  // Also check if any matching asset IDs are actively referenced by projects (defense-in-depth)
  const matchingAssetIds = matchingAssets.map((a) => a.id);
  if (matchingAssetIds.length > 0) {
    await db
      .select({ id: projects.id })
      .from(projects)
      .where(
        or(
          inArray(projects.originalAssetId, matchingAssetIds),
          inArray(projects.watermarkAssetId, matchingAssetIds)
        )
      )
      .limit(1);
  }

  let completed = 0;
  let skippedReferenced = 0;
  let retried = 0;
  let failed = 0;

  for (const job of claimed) {
    let stillReferenced = isProviderKeyStillReferenced(job.provider_file_key, matchingAssets);
    if (!stillReferenced) {
      // Immediate defense-in-depth verification right before provider deletion
      const liveRefs = await db
        .select({
          providerFileKey: mediaAssets.providerFileKey,
          previewFileKey: mediaAssets.previewFileKey,
        })
        .from(mediaAssets)
        .where(
          or(
            eq(mediaAssets.providerFileKey, job.provider_file_key),
            eq(mediaAssets.previewFileKey, job.provider_file_key)
          )
        )
        .limit(1);
      stillReferenced = isProviderKeyStillReferenced(job.provider_file_key, liveRefs);
    }
    if (stillReferenced) {
      // Key is still referenced by an active asset — never delete from Uploadthing; close job safely.
      await db
        .update(storageCleanupJobs)
        .set({
          status: 'completed',
          lastError: 'Skipped deletion: key is still referenced by an active asset.',
          lockedAt: null,
          lockedBy: null,
          nextRetryAt: null,
          updatedAt: new Date(),
        })
        .where(eq(storageCleanupJobs.id, job.id));
      skippedReferenced += 1;
      continue;
    }

    const nextAttempts = (job.attempts ?? 0) + 1;
    let deletedOk = false;
    let errorMessage: string | null = null;

    try {
      const res = await utapi.deleteFiles([job.provider_file_key]);
      if (res.success) {
        deletedOk = true;
      } else {
        errorMessage = 'Uploadthing deleteFiles returned success=false';
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Unknown Uploadthing deletion error';
      // Treat explicit "not found" as idempotent success so already-deleted files don't loop forever.
      if (/not\s*found|404|already\s*deleted/i.test(raw)) {
        deletedOk = true;
      } else {
        errorMessage = raw.slice(0, 500);
      }
    }

    const outcome = evaluateCleanupJobOutcome({
      attemptsAfterRun: nextAttempts,
      succeeded: deletedOk,
      maxAttempts: CLEANUP_MAX_ATTEMPTS,
    });

    await db
      .update(storageCleanupJobs)
      .set({
        status: outcome.nextStatus,
        attempts: nextAttempts,
        lastError: deletedOk ? null : errorMessage,
        nextRetryAt: outcome.nextRetryAt,
        lockedAt: null,
        lockedBy: null,
        updatedAt: new Date(),
      })
      .where(eq(storageCleanupJobs.id, job.id));

    if (outcome.nextStatus === 'completed') {
      completed += 1;
    } else if (outcome.nextStatus === 'failed') {
      failed += 1;
    } else {
      retried += 1;
    }
  }

  return {
    workerId,
    claimed: claimed.length,
    completed,
    skippedReferenced,
    retried,
    failed,
    recoveredStaleLocks,
    storageConfigured: true,
  };
}
