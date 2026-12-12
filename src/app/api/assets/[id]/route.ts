import { NextRequest } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import { mediaAssets, projects, userProfiles } from '@/db/schema';
import { privateJson, requireAuthenticatedDb } from '@/lib/cloud/http';
import { RATE_LIMIT_POLICIES } from '@/lib/cloud/rateLimit';
import {
  evaluateAssetDeletionDependencies,
  uuidSchema,
} from '@/lib/cloud/validation';
import { deletePrivateFilesWithRecovery } from '@/lib/storage/uploadthing';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  const guard = await requireAuthenticatedDb(req);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return privateJson({ code: 'INVALID_ID', error: 'Invalid asset ID.' }, 400);
  }

  const { user, db } = guard;
  const [asset] = await db
    .select()
    .from(mediaAssets)
    .where(and(eq(mediaAssets.id, id), eq(mediaAssets.ownerId, user.id), eq(mediaAssets.status, 'ready')))
    .limit(1);

  if (!asset) {
    return privateJson({ code: 'ASSET_NOT_FOUND', error: 'Image asset not found.' }, 404);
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

  const deps = evaluateAssetDeletionDependencies(asset.id, ownerProjects);

  return privateJson({
    asset: {
      id: asset.id,
      purpose: asset.purpose,
      originalFilename: asset.originalFilename,
      detectedMime: asset.detectedMime,
      byteSize: asset.byteSize,
      width: asset.width,
      height: asset.height,
      hasTransparency: asset.hasTransparency,
      hasPreview: Boolean(asset.previewFileKey),
      thumbnailUrl: `/api/assets/${asset.id}/content?variant=${asset.previewFileKey ? 'preview' : 'original'}`,
      contentUrl: `/api/assets/${asset.id}/content?variant=original`,
      referencingProjects: deps.blockingProjects.map((p) => ({ id: p.id, title: p.title })),
      createdAt: asset.createdAt.toISOString(),
      updatedAt: asset.updatedAt.toISOString(),
    },
  });
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const guard = await requireAuthenticatedDb(req, {
    requireStorage: true,
    checkOrigin: true,
    rateLimit: RATE_LIMIT_POLICIES.assetDelete,
  });
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return privateJson({ code: 'INVALID_ID', error: 'Invalid asset ID.' }, 400);
  }

  const { user, db } = guard;
  const [asset] = await db
    .select()
    .from(mediaAssets)
    .where(and(eq(mediaAssets.id, id), eq(mediaAssets.ownerId, user.id)))
    .limit(1);

  if (!asset) {
    return privateJson({ code: 'ASSET_NOT_FOUND', error: 'Image asset not found.' }, 404);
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

  const deps = evaluateAssetDeletionDependencies(asset.id, ownerProjects);
  const forceDeleteProjects = req.nextUrl.searchParams.get('forceDeleteProjects') === 'true';

  if (!deps.canDeleteDirectly && !forceDeleteProjects) {
    return privateJson(
      {
        code: 'ASSET_IN_USE',
        error: 'This image is referenced by one or more saved projects.',
        blockingProjects: deps.blockingProjects,
      },
      409
    );
  }

  const deletedProjectIds: string[] = [];
  if (!deps.canDeleteDirectly && forceDeleteProjects) {
    const blockingIds = deps.blockingProjects.map((p) => p.id);
    if (blockingIds.length > 0) {
      await db
        .delete(projects)
        .where(and(eq(projects.ownerId, user.id), inArray(projects.id, blockingIds)));
      deletedProjectIds.push(...blockingIds);
    }
  }

  try {
    await db
      .update(userProfiles)
      .set({ avatarAssetId: null, updatedAt: new Date() })
      .where(and(eq(userProfiles.userId, user.id), eq(userProfiles.avatarAssetId, asset.id)));
  } catch {
    // Ignore if user_profiles migration has not yet been applied
  }

  const deletedRows = await db
    .delete(mediaAssets)
    .where(and(eq(mediaAssets.id, asset.id), eq(mediaAssets.ownerId, user.id)))
    .returning({ id: mediaAssets.id });

  if (deletedRows.length === 0) {
    return privateJson({ code: 'ASSET_NOT_FOUND', error: 'Image asset not found.' }, 404);
  }

  const keysToDelete = [asset.providerFileKey, ...(asset.previewFileKey ? [asset.previewFileKey] : [])];
  await deletePrivateFilesWithRecovery({
    ownerId: user.id,
    keys: keysToDelete,
    reason: 'user_asset_delete',
  });

  return privateJson({
    deleted: true,
    deletedProjectIds,
  });
}
