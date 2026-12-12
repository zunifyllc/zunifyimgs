import { NextRequest } from 'next/server';
import { and, asc, desc, eq, ilike, ne, sql } from 'drizzle-orm';
import { mediaAssets, projects } from '@/db/schema';
import { privateJson, requireAuthenticatedDb } from '@/lib/cloud/http';
import { listSortSchema } from '@/lib/cloud/validation';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const guard = await requireAuthenticatedDb(req);
  if (!guard.ok) return guard.response;

  const { user, db } = guard;
  const purposeParam = req.nextUrl.searchParams.get('purpose');
  const searchQuery = (req.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 120);
  const sortParsed = listSortSchema.safeParse(req.nextUrl.searchParams.get('sort') ?? 'newest');
  const sort = sortParsed.success ? sortParsed.data : 'newest';
  const rawLimit = Number.parseInt(req.nextUrl.searchParams.get('limit') ?? '30', 10);
  const rawOffset = Number.parseInt(req.nextUrl.searchParams.get('offset') ?? '0', 10);
  const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(100, rawLimit)) : 30;
  const offset = Number.isFinite(rawOffset) ? Math.max(0, rawOffset) : 0;

  const conditions = [
    eq(mediaAssets.ownerId, user.id),
    eq(mediaAssets.status, 'ready'),
    ne(mediaAssets.purpose, 'avatar'),
  ];
  if (purposeParam === 'original' || purposeParam === 'watermark') {
    conditions.push(eq(mediaAssets.purpose, purposeParam));
  }
  if (searchQuery) {
    conditions.push(ilike(mediaAssets.originalFilename, `%${searchQuery}%`));
  }

  const orderByClause =
    sort === 'oldest'
      ? asc(mediaAssets.createdAt)
      : sort === 'name'
        ? asc(mediaAssets.originalFilename)
        : desc(mediaAssets.createdAt);

  const [statsRows, assets, ownerProjects] = await Promise.all([
    db
      .select({
        count: sql<number>`count(*)::int`,
        bytes: sql<number>`coalesce(sum(${mediaAssets.byteSize}), 0)::bigint`,
      })
      .from(mediaAssets)
      .where(and(...conditions)),
    db
      .select({
        id: mediaAssets.id,
        purpose: mediaAssets.purpose,
        originalFilename: mediaAssets.originalFilename,
        detectedMime: mediaAssets.detectedMime,
        byteSize: mediaAssets.byteSize,
        width: mediaAssets.width,
        height: mediaAssets.height,
        hasTransparency: mediaAssets.hasTransparency,
        hasPreview: mediaAssets.previewFileKey,
        createdAt: mediaAssets.createdAt,
        updatedAt: mediaAssets.updatedAt,
      })
      .from(mediaAssets)
      .where(and(...conditions))
      .orderBy(orderByClause)
      .limit(limit)
      .offset(offset),
    db
      .select({
        id: projects.id,
        title: projects.title,
        originalAssetId: projects.originalAssetId,
        watermarkAssetId: projects.watermarkAssetId,
      })
      .from(projects)
      .where(eq(projects.ownerId, user.id)),
  ]);

  const total = Number(statsRows[0]?.count ?? 0);
  const storageBytesUsed = Number(statsRows[0]?.bytes ?? 0);

  const refCountMap = new Map<string, Array<{ id: string; title: string }>>();
  for (const p of ownerProjects) {
    const origList = refCountMap.get(p.originalAssetId) ?? [];
    origList.push({ id: p.id, title: p.title });
    refCountMap.set(p.originalAssetId, origList);

    if (p.watermarkAssetId && p.watermarkAssetId !== p.originalAssetId) {
      const wmList = refCountMap.get(p.watermarkAssetId) ?? [];
      wmList.push({ id: p.id, title: p.title });
      refCountMap.set(p.watermarkAssetId, wmList);
    }
  }

  return privateJson({
    total,
    hasMore: offset + assets.length < total,
    storageBytesUsed,
    assets: assets.map((asset) => {
      const refs = refCountMap.get(asset.id) ?? [];
      return {
        id: asset.id,
        purpose: asset.purpose,
        originalFilename: asset.originalFilename,
        detectedMime: asset.detectedMime,
        byteSize: asset.byteSize,
        width: asset.width,
        height: asset.height,
        hasTransparency: asset.hasTransparency,
        hasPreview: Boolean(asset.hasPreview),
        thumbnailUrl: `/api/assets/${asset.id}/content?variant=${asset.hasPreview ? 'preview' : 'original'}`,
        contentUrl: `/api/assets/${asset.id}/content?variant=original`,
        referencingProjects: refs,
        createdAt: asset.createdAt.toISOString(),
        updatedAt: asset.updatedAt.toISOString(),
      };
    }),
  });
}
