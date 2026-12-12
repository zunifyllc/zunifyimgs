import { NextRequest } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import { mediaAssets, projects } from '@/db/schema';
import { privateJson, requireAuthenticatedDb } from '@/lib/cloud/http';
import { RATE_LIMIT_POLICIES } from '@/lib/cloud/rateLimit';
import {
  bulkDeleteIdsSchema,
  evaluateAssetDeletionDependencies,
} from '@/lib/cloud/validation';
import { deletePrivateFilesWithRecovery } from '@/lib/storage/uploadthing';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const guard = await requireAuthenticatedDb(req, {
    requireStorage: true,
    checkOrigin: true,
    rateLimit: RATE_LIMIT_POLICIES.assetDelete,
  });
  if (!guard.ok) return guard.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return privateJson({ code: 'INVALID_JSON', error: 'Invalid JSON request body.' }, 400);
  }

  const parsed = bulkDeleteIdsSchema.safeParse(body);
  if (!parsed.success) {
    return privateJson(
      { code: 'VALIDATION_ERROR', error: parsed.error.issues[0]?.message || 'Invalid asset IDs.' },
      400
    );
  }

  const { user, db } = guard;
  const uniqueIds = Array.from(new Set(parsed.data.ids));
  const forceDeleteProjects = parsed.data.forceDeleteProjects;

  const ownedAssets = await db
    .select()
    .from(mediaAssets)
    .where(and(eq(mediaAssets.ownerId, user.id), inArray(mediaAssets.id, uniqueIds)));

  if (ownedAssets.length === 0) {
    return privateJson({ deletedCount: 0, deletedIds: [], deletedProjectIds: [] });
  }

  const ownerProjects = await db
    .select({
      id: projects.id,
      title: projects.title,
      originalAssetId: projects.originalAssetId,
      watermarkAssetId: projects.watermarkAssetId,
    })
    .from(projects)
    .where(eq(projects.ownerId, user.id));

  const blockingMap = new Map<string, { id: string; title: string; role: 'original' | 'watermark' | 'both' }>();
  for (const asset of ownedAssets) {
    const deps = evaluateAssetDeletionDependencies(asset.id, ownerProjects);
    for (const bp of deps.blockingProjects) {
      blockingMap.set(bp.id, bp);
    }
  }

  const blockingProjects = Array.from(blockingMap.values());
  if (blockingProjects.length > 0 && !forceDeleteProjects) {
    return privateJson(
      {
        code: 'ASSET_IN_USE',
        error: 'One or more selected images are referenced by saved projects.',
        blockingProjects,
      },
      409
    );
  }

  const deletedProjectIds: string[] = [];
  if (blockingProjects.length > 0 && forceDeleteProjects) {
    const blockingIds = blockingProjects.map((p) => p.id);
    await db
      .delete(projects)
      .where(and(eq(projects.ownerId, user.id), inArray(projects.id, blockingIds)));
    deletedProjectIds.push(...blockingIds);
  }

  const ownedAssetIds = ownedAssets.map((a) => a.id);
  const deletedRows = await db
    .delete(mediaAssets)
    .where(and(eq(mediaAssets.ownerId, user.id), inArray(mediaAssets.id, ownedAssetIds)))
    .returning({ id: mediaAssets.id });

  const keysToDelete = ownedAssets.flatMap((asset) =>
    asset.previewFileKey ? [asset.providerFileKey, asset.previewFileKey] : [asset.providerFileKey]
  );

  await deletePrivateFilesWithRecovery({
    ownerId: user.id,
    keys: keysToDelete,
    reason: 'user_asset_bulk_delete',
  });

  return privateJson({
    deletedCount: deletedRows.length,
    deletedIds: deletedRows.map((row) => row.id),
    deletedProjectIds,
  });
}
