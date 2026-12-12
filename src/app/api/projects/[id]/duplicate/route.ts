import { NextRequest } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import { mediaAssets, projects } from '@/db/schema';
import { privateJson, requireAuthenticatedDb } from '@/lib/cloud/http';
import { RATE_LIMIT_POLICIES } from '@/lib/cloud/rateLimit';
import { uuidSchema } from '@/lib/cloud/validation';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

function serializeAssetSummary(asset: typeof mediaAssets.$inferSelect | undefined) {
  if (!asset) return null;
  return {
    id: asset.id,
    originalFilename: asset.originalFilename,
    detectedMime: asset.detectedMime,
    byteSize: asset.byteSize,
    width: asset.width,
    height: asset.height,
    hasTransparency: asset.hasTransparency,
    hasPreview: Boolean(asset.previewFileKey),
    thumbnailUrl: `/api/assets/${asset.id}/content?variant=${asset.previewFileKey ? 'preview' : 'original'}`,
    contentUrl: `/api/assets/${asset.id}/content?variant=original`,
  };
}

/**
 * Duplicates a saved project strictly within the authenticated user's account,
 * safely reusing existing originalAssetId and watermarkAssetId without duplicating blob storage.
 */
export async function POST(req: NextRequest, context: RouteContext) {
  const guard = await requireAuthenticatedDb(req, {
    checkOrigin: true,
    rateLimit: RATE_LIMIT_POLICIES.projectWrite,
  });
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return privateJson({ code: 'INVALID_ID', error: 'Invalid project ID.' }, 400);
  }

  const { user, db } = guard;
  const [source] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, id), eq(projects.ownerId, user.id)))
    .limit(1);

  if (!source) {
    return privateJson({ code: 'PROJECT_NOT_FOUND', error: 'Project not found.' }, 404);
  }

  const suffix = ' (Copy)';
  const baseTitle = source.title.slice(0, Math.max(1, 120 - suffix.length)).trim();
  const nextTitle = `${baseTitle}${suffix}`;

  try {
    const [created] = await db
      .insert(projects)
      .values({
        ownerId: user.id,
        title: nextTitle,
        originalAssetId: source.originalAssetId,
        watermarkAssetId: source.watermarkAssetId,
        schemaVersion: source.schemaVersion,
        editorState: source.editorState,
        revision: 1,
        idempotencyKey: null,
      })
      .returning();

    const assetIds = created.watermarkAssetId
      ? Array.from(new Set([created.originalAssetId, created.watermarkAssetId]))
      : [created.originalAssetId];
    const assets = await db
      .select()
      .from(mediaAssets)
      .where(and(eq(mediaAssets.ownerId, user.id), inArray(mediaAssets.id, assetIds)));
    const assetMap = new Map(assets.map((a) => [a.id, a]));

    return privateJson(
      {
        project: {
          id: created.id,
          title: created.title,
          originalAssetId: created.originalAssetId,
          watermarkAssetId: created.watermarkAssetId,
          schemaVersion: created.schemaVersion,
          editorState: created.editorState,
          revision: created.revision,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
          originalAsset: serializeAssetSummary(assetMap.get(created.originalAssetId)),
          watermarkAsset: created.watermarkAssetId
            ? serializeAssetSummary(assetMap.get(created.watermarkAssetId))
            : null,
        },
      },
      201
    );
  } catch {
    return privateJson({ code: 'DUPLICATE_FAILED', error: 'Could not duplicate project.' }, 500);
  }
}
