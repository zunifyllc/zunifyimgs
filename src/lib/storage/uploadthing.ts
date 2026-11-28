import 'server-only';

import { UTApi, UTFile } from 'uploadthing/server';
import { getUploadthingToken } from '@/lib/cloud/env';
import { getDb } from '@/db';
import { storageCleanupJobs } from '@/db/schema';

let cachedApi: UTApi | null = null;
let cachedToken: string | null = null;

export function getUTApi(): UTApi | null {
  const token = getUploadthingToken();
  if (!token) return null;

  if (!cachedApi || cachedToken !== token) {
    cachedApi = new UTApi({ token });
    cachedToken = token;
  }
  return cachedApi;
}

export async function uploadPrivateBufferToUploadthing(params: {
  bytes: Uint8Array;
  fileName: string;
  mimeType: string;
  customId?: string;
}): Promise<{ key: string; size: number }> {
  const utapi = getUTApi();
  if (!utapi) {
    throw new Error('STORAGE_NOT_CONFIGURED');
  }

  const copy = new Uint8Array(params.bytes.byteLength);
  copy.set(params.bytes);
  const file = new UTFile([copy.buffer], params.fileName, {
    type: params.mimeType,
    customId: params.customId,
  });

  try {
    const result = await utapi.uploadFiles(file, { acl: 'private' });
    if (result.error || !result.data?.key) {
      const serialized = JSON.stringify(result.error ?? '');
      if (/private files are not allowed for free apps/i.test(serialized)) {
        throw new Error('PRIVATE_STORAGE_PLAN_REQUIRED');
      }
      throw new Error(result.error?.message || 'Uploadthing private upload failed.');
    }

    // Enforce private ACL explicitly so private access does not rely solely on defaults.
    try {
      await utapi.updateACL(result.data.key, 'private');
    } catch {
      // Some Uploadthing plans enforce app-level private ACL directly; do not fail if already private.
    }

    return {
      key: result.data.key,
      size: result.data.size,
    };
  } catch (err) {
    if (err instanceof Error && err.message === 'PRIVATE_STORAGE_PLAN_REQUIRED') {
      throw err;
    }
    const raw =
      err instanceof Error
        ? `${err.message} ${JSON.stringify((err as { data?: unknown; cause?: unknown }).data ?? '')}`
        : String(err);
    if (/private files are not allowed for free apps/i.test(raw)) {
      throw new Error('PRIVATE_STORAGE_PLAN_REQUIRED');
    }
    throw err;
  }
}

export async function createPrivateSignedUrl(
  providerFileKey: string,
  expiresInSeconds = 120
): Promise<string> {
  const utapi = getUTApi();
  if (!utapi) {
    throw new Error('STORAGE_NOT_CONFIGURED');
  }

  const res = await utapi.generateSignedURL(providerFileKey, {
    expiresIn: expiresInSeconds,
  });

  if (!res?.ufsUrl) {
    throw new Error('Could not generate signed URL for private file.');
  }

  return res.ufsUrl;
}

/**
 * Deletes provider keys from Uploadthing. If provider deletion fails, records
 * a recoverable storage_cleanup_jobs entry so cleanup can be retried safely.
 */
export async function deletePrivateFilesWithRecovery(params: {
  ownerId: string;
  keys: string[];
  reason: string;
}): Promise<{ deleted: boolean; queuedForRetry: boolean }> {
  const uniqueKeys = Array.from(new Set(params.keys.filter(Boolean)));
  if (uniqueKeys.length === 0) {
    return { deleted: true, queuedForRetry: false };
  }

  const utapi = getUTApi();
  if (!utapi) {
    await enqueueCleanupJobs(params.ownerId, uniqueKeys, params.reason, 'STORAGE_NOT_CONFIGURED');
    return { deleted: false, queuedForRetry: true };
  }

  try {
    const res = await utapi.deleteFiles(uniqueKeys);
    if (!res.success) {
      await enqueueCleanupJobs(
        params.ownerId,
        uniqueKeys,
        params.reason,
        'Uploadthing deleteFiles returned success=false'
      );
      return { deleted: false, queuedForRetry: true };
    }
    return { deleted: true, queuedForRetry: false };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown deleteFiles error';
    await enqueueCleanupJobs(params.ownerId, uniqueKeys, params.reason, message);
    return { deleted: false, queuedForRetry: true };
  }
}

async function enqueueCleanupJobs(
  ownerId: string,
  keys: string[],
  reason: string,
  errorMessage: string
): Promise<void> {
  const db = getDb();
  if (!db) return;

  for (const key of keys) {
    try {
      await db
        .insert(storageCleanupJobs)
        .values({
          ownerId,
          providerFileKey: key,
          reason,
          attempts: 1,
          lastError: errorMessage.slice(0, 500),
          status: 'pending',
        })
        .onConflictDoUpdate({
          target: storageCleanupJobs.providerFileKey,
          set: {
            lastError: errorMessage.slice(0, 500),
            status: 'pending',
            updatedAt: new Date(),
          },
        });
    } catch {
      // Never throw inside cleanup fallback
    }
  }
}
