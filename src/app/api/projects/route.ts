import { NextRequest } from 'next/server';
import { and, asc, desc, eq, ilike, inArray, sql } from 'drizzle-orm';
import { mediaAssets, projects } from '@/db/schema';
import { privateJson, requireAuthenticatedDb } from '@/lib/cloud/http';
import { RATE_LIMIT_POLICIES } from '@/lib/cloud/rateLimit';
import {
  createProjectBodySchema,
  listSortSchema,
  normalizeProjectEditorState,
} from '@/lib/cloud/validation';

export const dynamic = 'force-dynamic';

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

export async function GET(req: NextRequest) {
  const guard = await requireAuthenticatedDb(req);
  if (!guard.ok) return guard.response;

  const { user, db } = guard;
  const searchQuery = (req.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 120);
  const sortParsed = listSortSchema.safeParse(req.nextUrl.searchParams.get('sort') ?? 'newest');
  const sort = sortParsed.success ? sortParsed.data : 'newest';
  const rawLimit = Number.parseInt(req.nextUrl.searchParams.get('limit') ?? '24', 10);
  const rawOffset = Number.parseInt(req.nextUrl.searchParams.get('offset') ?? '0', 10);
  const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(100, rawLimit)) : 24;
  const offset = Number.isFinite(rawOffset) ? Math.max(0, rawOffset) : 0;

  const conditions = [eq(projects.ownerId, user.id)];
  if (searchQuery) {
    conditions.push(ilike(projects.title, `%${searchQuery}%`));
  }

  const orderByClause =
    sort === 'oldest'
      ? asc(projects.updatedAt)
      : sort === 'name'
        ? asc(projects.title)
        : desc(projects.updatedAt);

  const [countRows, rows] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(projects)
      .where(and(...conditions)),
    db
      .select()
      .from(projects)
      .where(and(...conditions))
      .orderBy(orderByClause)
      .limit(limit)
      .offset(offset),
  ]);

  const total = Number(countRows[0]?.count ?? 0);

  const assetIds = Array.from(
    new Set(
      rows.flatMap((row) =>
        row.watermarkAssetId ? [row.originalAssetId, row.watermarkAssetId] : [row.originalAssetId]
      )
    )
  );

  const assetMap = new Map<string, typeof mediaAssets.$inferSelect>();
  if (assetIds.length > 0) {
    const assets = await db
      .select()
      .from(mediaAssets)
      .where(and(eq(mediaAssets.ownerId, user.id), inArray(mediaAssets.id, assetIds)));
    for (const a of assets) {
      assetMap.set(a.id, a);
    }
  }

  return privateJson({
    total,
    hasMore: offset + rows.length < total,
    projects: rows.map((row) => ({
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
    })),
  });
}

export async function POST(req: NextRequest) {
  const guard = await requireAuthenticatedDb(req, {
    checkOrigin: true,
    rateLimit: RATE_LIMIT_POLICIES.projectWrite,
  });
  if (!guard.ok) return guard.response;

  const { user, db } = guard;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return privateJson({ code: 'INVALID_JSON', error: 'Invalid JSON request body.' }, 400);
  }

  const parsed = createProjectBodySchema.safeParse(body);
  if (!parsed.success) {
    return privateJson(
      {
        code: 'VALIDATION_ERROR',
        error: parsed.error.issues[0]?.message || 'Invalid project data.',
      },
      400
    );
  }

  const { title, originalAssetId, watermarkAssetId, editorState, idempotencyKey } = parsed.data;

  if (idempotencyKey) {
    const [existing] = await db
      .select()
      .from(projects)
      .where(and(eq(projects.ownerId, user.id), eq(projects.idempotencyKey, idempotencyKey)))
      .limit(1);

    if (existing) {
      return privateJson({
        project: {
          id: existing.id,
          title: existing.title,
          originalAssetId: existing.originalAssetId,
          watermarkAssetId: existing.watermarkAssetId,
          schemaVersion: existing.schemaVersion,
          editorState: existing.editorState,
          revision: existing.revision,
          createdAt: existing.createdAt.toISOString(),
          updatedAt: existing.updatedAt.toISOString(),
        },
        deduplicated: true,
      });
    }
  }

  const requiredAssetIds = watermarkAssetId
    ? Array.from(new Set([originalAssetId, watermarkAssetId]))
    : [originalAssetId];

  const ownedAssets = await db
    .select()
    .from(mediaAssets)
    .where(
      and(
        eq(mediaAssets.ownerId, user.id),
        eq(mediaAssets.status, 'ready'),
        inArray(mediaAssets.id, requiredAssetIds)
      )
    );

  const ownedMap = new Map(ownedAssets.map((a) => [a.id, a]));
  if (!ownedMap.has(originalAssetId)) {
    return privateJson(
      { code: 'ASSET_NOT_FOUND', error: 'Original image asset was not found in your account.' },
      404
    );
  }
  if (watermarkAssetId && !ownedMap.has(watermarkAssetId)) {
    return privateJson(
      { code: 'ASSET_NOT_FOUND', error: 'Watermark image asset was not found in your account.' },
      404
    );
  }

  const normalizedState = normalizeProjectEditorState(editorState, watermarkAssetId ?? null);

  try {
    const [created] = await db
      .insert(projects)
      .values({
        ownerId: user.id,
        title,
        originalAssetId,
        watermarkAssetId: watermarkAssetId ?? null,
        schemaVersion: normalizedState.schemaVersion,
        editorState: normalizedState,
        revision: 1,
        idempotencyKey: idempotencyKey ?? null,
      })
      .returning();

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
          originalAsset: serializeAssetSummary(ownedMap.get(created.originalAssetId)),
          watermarkAsset: created.watermarkAssetId
            ? serializeAssetSummary(ownedMap.get(created.watermarkAssetId))
            : null,
        },
      },
      201
    );
  } catch {
    if (idempotencyKey) {
      const [existing] = await db
        .select()
        .from(projects)
        .where(and(eq(projects.ownerId, user.id), eq(projects.idempotencyKey, idempotencyKey)))
        .limit(1);
      if (existing) {
        return privateJson({
          project: {
            id: existing.id,
            title: existing.title,
            originalAssetId: existing.originalAssetId,
            watermarkAssetId: existing.watermarkAssetId,
            schemaVersion: existing.schemaVersion,
            editorState: existing.editorState,
            revision: existing.revision,
            createdAt: existing.createdAt.toISOString(),
            updatedAt: existing.updatedAt.toISOString(),
          },
          deduplicated: true,
        });
      }
    }
    return privateJson({ code: 'CREATE_FAILED', error: 'Could not save project.' }, 500);
  }
}
