import { NextRequest } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import { mediaAssets, projects } from '@/db/schema';
import { privateJson, requireAuthenticatedDb } from '@/lib/cloud/http';
import { RATE_LIMIT_POLICIES } from '@/lib/cloud/rateLimit';
import {
  evaluateRevisionConflict,
  normalizeProjectEditorState,
  updateProjectBodySchema,
  uuidSchema,
} from '@/lib/cloud/validation';
import type { DatabaseClient } from '@/db';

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

async function hydrateProject(
  db: DatabaseClient,
  ownerId: string,
  row: typeof projects.$inferSelect
) {
  const ids = row.watermarkAssetId
    ? Array.from(new Set([row.originalAssetId, row.watermarkAssetId]))
    : [row.originalAssetId];

  const assets = await db
    .select()
    .from(mediaAssets)
    .where(and(eq(mediaAssets.ownerId, ownerId), inArray(mediaAssets.id, ids)));
  const assetMap = new Map(assets.map((a) => [a.id, a]));

  return {
    id: row.id,
    title: row.title,
    originalAssetId: row.originalAssetId,
    watermarkAssetId: row.watermarkAssetId,
    schemaVersion: row.schemaVersion,
    editorState: row.editorState,
    revision: row.revision,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    originalAsset: serializeAssetSummary(assetMap.get(row.originalAssetId)),
    watermarkAsset: row.watermarkAssetId
      ? serializeAssetSummary(assetMap.get(row.watermarkAssetId))
      : null,
  };
}

export async function GET(req: NextRequest, context: RouteContext) {
  const guard = await requireAuthenticatedDb(req);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return privateJson({ code: 'INVALID_ID', error: 'Invalid project ID.' }, 400);
  }

  const { user, db } = guard;
  const [row] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, id), eq(projects.ownerId, user.id)))
    .limit(1);

  if (!row) {
    return privateJson({ code: 'PROJECT_NOT_FOUND', error: 'Project not found.' }, 404);
  }

  const project = await hydrateProject(db, user.id, row);
  return privateJson({ project });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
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

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return privateJson({ code: 'INVALID_JSON', error: 'Invalid JSON request body.' }, 400);
  }

  const parsed = updateProjectBodySchema.safeParse(body);
  if (!parsed.success) {
    return privateJson(
      {
        code: 'VALIDATION_ERROR',
        error: parsed.error.issues[0]?.message || 'Invalid project update data.',
      },
      400
    );
  }

  const [existing] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, id), eq(projects.ownerId, user.id)))
    .limit(1);

  if (!existing) {
    return privateJson({ code: 'PROJECT_NOT_FOUND', error: 'Project not found.' }, 404);
  }

  const revCheck = evaluateRevisionConflict({
    currentRevision: existing.revision,
    expectedRevision: parsed.data.expectedRevision,
  });

  if (!revCheck.ok) {
    const currentProject = await hydrateProject(db, user.id, existing);
    return privateJson(
      {
        code: 'REVISION_CONFLICT',
        error: 'This project was modified elsewhere. Reload the latest saved version or save as a new copy.',
        currentProject,
      },
      409
    );
  }

  const nextOriginalAssetId = parsed.data.originalAssetId ?? existing.originalAssetId;
  const nextWatermarkAssetId =
    parsed.data.watermarkAssetId !== undefined
      ? parsed.data.watermarkAssetId
      : existing.watermarkAssetId;

  const requiredAssetIds = nextWatermarkAssetId
    ? Array.from(new Set([nextOriginalAssetId, nextWatermarkAssetId]))
    : [nextOriginalAssetId];

  const ownedAssets = await db
    .select({ id: mediaAssets.id })
    .from(mediaAssets)
    .where(
      and(
        eq(mediaAssets.ownerId, user.id),
        eq(mediaAssets.status, 'ready'),
        inArray(mediaAssets.id, requiredAssetIds)
      )
    );
  const ownedIds = new Set(ownedAssets.map((a) => a.id));

  if (!ownedIds.has(nextOriginalAssetId)) {
    return privateJson(
      { code: 'ASSET_NOT_FOUND', error: 'Original image asset was not found in your account.' },
      404
    );
  }
  if (nextWatermarkAssetId && !ownedIds.has(nextWatermarkAssetId)) {
    return privateJson(
      { code: 'ASSET_NOT_FOUND', error: 'Watermark image asset was not found in your account.' },
      404
    );
  }

  const nextState = parsed.data.editorState
    ? normalizeProjectEditorState(parsed.data.editorState, nextWatermarkAssetId)
    : existing.editorState;

  const [updated] = await db
    .update(projects)
    .set({
      title: parsed.data.title ?? existing.title,
      originalAssetId: nextOriginalAssetId,
      watermarkAssetId: nextWatermarkAssetId,
      schemaVersion: nextState.schemaVersion,
      editorState: nextState,
      revision: revCheck.nextRevision,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(projects.id, existing.id),
        eq(projects.ownerId, user.id),
        eq(projects.revision, parsed.data.expectedRevision)
      )
    )
    .returning();

  if (!updated) {
    const [latest] = await db
      .select()
      .from(projects)
      .where(and(eq(projects.id, existing.id), eq(projects.ownerId, user.id)))
      .limit(1);
    const currentProject = latest ? await hydrateProject(db, user.id, latest) : null;
    return privateJson(
      {
        code: 'REVISION_CONFLICT',
        error: 'This project was modified concurrently.',
        currentProject,
      },
      409
    );
  }

  const project = await hydrateProject(db, user.id, updated);
  return privateJson({ project });
}

export async function DELETE(req: NextRequest, context: RouteContext) {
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
  const deleted = await db
    .delete(projects)
    .where(and(eq(projects.id, id), eq(projects.ownerId, user.id)))
    .returning({ id: projects.id });

  if (deleted.length === 0) {
    return privateJson({ code: 'PROJECT_NOT_FOUND', error: 'Project not found.' }, 404);
  }

  return privateJson({ deleted: true });
}
