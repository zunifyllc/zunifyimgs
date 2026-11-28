import { NextRequest } from 'next/server';
import { and, desc, eq } from 'drizzle-orm';
import { mediaAssets, projects } from '@/db/schema';
import { privateJson, requireAuthenticatedDb } from '@/lib/cloud/http';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const guard = await requireAuthenticatedDb(req);
  if (!guard.ok) return guard.response;

  const { user, db } = guard;
  const purposeParam = req.nextUrl.searchParams.get('purpose');

  const conditions = [eq(mediaAssets.ownerId, user.id), eq(mediaAssets.status, 'ready')];
  if (purposeParam === 'original' || purposeParam === 'watermark') {
    conditions.push(eq(mediaAssets.purpose, purposeParam));
  }

  const [assets, ownerProjects] = await Promise.all([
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
      .orderBy(desc(mediaAssets.createdAt)),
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
