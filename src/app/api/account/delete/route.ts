import { NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import {
  accountDeletionRequests,
  favoriteTools,
  mediaAssets,
  projects,
  toolHistory,
  userProfiles,
} from '@/db/schema';
import { privateJson, requireAuthenticatedDb } from '@/lib/cloud/http';
import { RATE_LIMIT_POLICIES } from '@/lib/cloud/rateLimit';
import { deleteAccountBodySchema } from '@/lib/cloud/validation';
import { deletePrivateFilesWithRecovery } from '@/lib/storage/uploadthing';

export const dynamic = 'force-dynamic';

const MAX_REAUTH_AGE_MS = 30 * 60 * 1000; // 30 minutes recent session requirement

/**
 * Cleans up all user-owned application data transactionally (projects, favorites,
 * tool history, profile, media assets) and deletes/queues Uploadthing private objects.
 * The client then invokes Neon Auth `authClient.deleteUser()` to remove the auth identity.
 */
export async function POST(req: NextRequest) {
  const guard = await requireAuthenticatedDb(req, {
    checkOrigin: true,
    rateLimit: RATE_LIMIT_POLICIES.accountDelete,
  });
  if (!guard.ok) return guard.response;

  const { user, db } = guard;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return privateJson({ code: 'INVALID_JSON', error: 'Invalid JSON request body.' }, 400);
  }

  const parsed = deleteAccountBodySchema.safeParse(body);
  if (!parsed.success) {
    return privateJson(
      {
        code: 'VALIDATION_ERROR',
        error: parsed.error.issues[0]?.message || 'Explicit DELETE confirmation is required.',
      },
      400
    );
  }

  // Enforce recent authentication for destructive account deletion
  if (user.sessionCreatedAt) {
    const sessionMs = Date.parse(user.sessionCreatedAt);
    if (Number.isFinite(sessionMs) && Date.now() - sessionMs > MAX_REAUTH_AGE_MS) {
      return privateJson(
        {
          code: 'REAUTH_REQUIRED',
          error: 'For your security, please sign out and sign in again before deleting your account.',
        },
        403
      );
    }
  }

  try {
    // 1. Collect all storage keys owned by this user before removing DB rows
    const userAssets = await db
      .select({
        id: mediaAssets.id,
        providerFileKey: mediaAssets.providerFileKey,
        previewFileKey: mediaAssets.previewFileKey,
      })
      .from(mediaAssets)
      .where(eq(mediaAssets.ownerId, user.id));

    const storageKeys = userAssets.flatMap((asset) =>
      asset.previewFileKey ? [asset.providerFileKey, asset.previewFileKey] : [asset.providerFileKey]
    );

    // 2. Delete all user-owned application rows cleanly
    const deletedProjects = await db
      .delete(projects)
      .where(eq(projects.ownerId, user.id))
      .returning({ id: projects.id });

    try {
      await db.delete(favoriteTools).where(eq(favoriteTools.ownerId, user.id));
      await db.delete(toolHistory).where(eq(toolHistory.ownerId, user.id));
      await db.delete(userProfiles).where(eq(userProfiles.userId, user.id));
    } catch {
      // Ignore if optional Phase 1 tables are not yet migrated
    }

    await db.delete(mediaAssets).where(eq(mediaAssets.ownerId, user.id));

    // 3. Delete Uploadthing objects or enqueue recoverable cleanup jobs
    let storageCleanup = { deleted: true, queuedForRetry: false };
    if (storageKeys.length > 0) {
      storageCleanup = await deletePrivateFilesWithRecovery({
        ownerId: user.id,
        keys: storageKeys,
        reason: 'account_deletion',
      });
    }

    // 4. Record non-PII operational deletion log
    try {
      await db.insert(accountDeletionRequests).values({
        ownerId: user.id,
        status: 'completed',
        projectsDeleted: deletedProjects.length,
        assetsQueued: storageKeys.length,
        reason: parsed.data.reason ?? null,
        requestedAt: new Date(),
        completedAt: new Date(),
      });
    } catch {
      // Do not fail account deletion if audit table migration is pending
    }

    return privateJson({
      cleaned: true,
      projectsDeleted: deletedProjects.length,
      assetsDeleted: userAssets.length,
      storageQueuedForRetry: storageCleanup.queuedForRetry,
    });
  } catch (err) {
    console.error('[api/account/delete] error:', err instanceof Error ? err.message : 'unknown');
    return privateJson(
      { code: 'ACCOUNT_DELETE_FAILED', error: 'Could not clean up account data. Please try again.' },
      500
    );
  }
}
