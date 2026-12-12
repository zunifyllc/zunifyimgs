import { NextRequest } from 'next/server';
import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import {
  favoriteTools,
  mediaAssets,
  projects,
  toolHistory,
  userProfiles,
} from '@/db/schema';
import {
  getConfiguredUserStorageQuotaBytes,
  getMaxCloudUploadBytes,
} from '@/lib/cloud/env';
import { privateJson, requireAuthenticatedDb } from '@/lib/cloud/http';
import {
  computeStorageUsageSummary,
  type StorageUsageRowInput,
} from '@/lib/cloud/validation';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const guard = await requireAuthenticatedDb(req);
  if (!guard.ok) return guard.response;

  const { user, db } = guard;

  try {
    const [projectCountRows, recentProjectRows, recentImageRows] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(projects)
        .where(eq(projects.ownerId, user.id)),
      db
        .select()
        .from(projects)
        .where(eq(projects.ownerId, user.id))
        .orderBy(desc(projects.updatedAt))
        .limit(6),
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
          previewFileKey: mediaAssets.previewFileKey,
          createdAt: mediaAssets.createdAt,
        })
        .from(mediaAssets)
        .where(
          and(
            eq(mediaAssets.ownerId, user.id),
            eq(mediaAssets.status, 'ready'),
            ne(mediaAssets.purpose, 'avatar')
          )
        )
        .orderBy(desc(mediaAssets.createdAt))
        .limit(6),
    ]);

    // DB-backed storage usage breakdown across originals, watermarks, avatars, previews, and encryption overhead.
    // Gracefully falls back if Phase 2 encrypted_byte_size columns have not been migrated yet.
    let usageRows: StorageUsageRowInput[] = [];
    try {
      const rows = await db
        .select({
          purpose: mediaAssets.purpose,
          byteSize: mediaAssets.byteSize,
          encryptedByteSize: mediaAssets.encryptedByteSize,
          previewEncryptedByteSize: mediaAssets.previewEncryptedByteSize,
        })
        .from(mediaAssets)
        .where(and(eq(mediaAssets.ownerId, user.id), eq(mediaAssets.status, 'ready')));
      usageRows = rows;
    } catch {
      const fallbackRows = await db
        .select({
          purpose: mediaAssets.purpose,
          byteSize: mediaAssets.byteSize,
        })
        .from(mediaAssets)
        .where(and(eq(mediaAssets.ownerId, user.id), eq(mediaAssets.status, 'ready')));
      usageRows = fallbackRows.map((r) => ({
        purpose: r.purpose,
        byteSize: r.byteSize,
        encryptedByteSize: null,
        previewEncryptedByteSize: null,
      }));
    }

    const storageUsage = computeStorageUsageSummary(
      usageRows,
      getConfiguredUserStorageQuotaBytes()
    );

    // Hydrate original asset thumbnails for recent projects
    const origIds = Array.from(new Set(recentProjectRows.map((p) => p.originalAssetId)));
    const assetMap = new Map<
      string,
      {
        id: string;
        originalFilename: string;
        detectedMime: string;
        byteSize: number;
        width: number | null;
        height: number | null;
        previewFileKey: string | null;
      }
    >();
    if (origIds.length > 0) {
      const origAssets = await db
        .select({
          id: mediaAssets.id,
          originalFilename: mediaAssets.originalFilename,
          detectedMime: mediaAssets.detectedMime,
          byteSize: mediaAssets.byteSize,
          width: mediaAssets.width,
          height: mediaAssets.height,
          previewFileKey: mediaAssets.previewFileKey,
        })
        .from(mediaAssets)
        .where(and(eq(mediaAssets.ownerId, user.id), inArray(mediaAssets.id, origIds)));
      for (const a of origAssets) {
        assetMap.set(a.id, a);
      }
    }

    // Optional new Phase 1 tables (graceful fallback if migration is pending)
    let profileRow: typeof userProfiles.$inferSelect | null = null;
    let favoriteRows: Array<{ toolSlug: string; createdAt: Date }> = [];
    let historyRows: Array<{ toolSlug: string; usageCount: number; lastUsedAt: Date }> = [];
    let schemaPending = false;

    try {
      const [profList, favList, histList] = await Promise.all([
        db.select().from(userProfiles).where(eq(userProfiles.userId, user.id)).limit(1),
        db
          .select({ toolSlug: favoriteTools.toolSlug, createdAt: favoriteTools.createdAt })
          .from(favoriteTools)
          .where(eq(favoriteTools.ownerId, user.id))
          .orderBy(desc(favoriteTools.createdAt))
          .limit(12),
        db
          .select({
            toolSlug: toolHistory.toolSlug,
            usageCount: toolHistory.usageCount,
            lastUsedAt: toolHistory.lastUsedAt,
          })
          .from(toolHistory)
          .where(eq(toolHistory.ownerId, user.id))
          .orderBy(desc(toolHistory.lastUsedAt))
          .limit(10),
      ]);
      profileRow = profList[0] ?? null;
      favoriteRows = favList;
      historyRows = histList;
    } catch {
      schemaPending = true;
    }

    const totalProjects = Number(projectCountRows[0]?.count ?? 0);

    return privateJson({
      schemaPending,
      user: {
        id: user.id,
        email: user.email,
        fullName: profileRow?.fullName || user.name || '',
        displayName: profileRow?.displayName || profileRow?.fullName || user.name || '',
        emailVerified: user.emailVerified,
        createdAt: user.createdAt,
        avatarUrl: profileRow?.avatarAssetId
          ? `/api/assets/${profileRow.avatarAssetId}/content?variant=original`
          : null,
        preferredLanguage: profileRow?.preferredLanguage === 'es' ? 'es' : 'en',
        preferredTheme:
          profileRow?.preferredTheme === 'light' || profileRow?.preferredTheme === 'dark'
            ? profileRow.preferredTheme
            : 'system',
      },
      stats: {
        totalProjects,
        totalImages: storageUsage.originalCount + storageUsage.watermarkCount,
        storageBytesUsed: storageUsage.encryptedBytesTotal,
        totalFavorites: favoriteRows.length,
        totalRecentTools: historyRows.length,
      },
      storageUsage: {
        ...storageUsage,
        totalProjects,
        maxUploadBytes: getMaxCloudUploadBytes(),
      },
      recentProjects: recentProjectRows.map((p) => {
        const asset = assetMap.get(p.originalAssetId);
        return {
          id: p.id,
          title: p.title,
          originalAssetId: p.originalAssetId,
          watermarkAssetId: p.watermarkAssetId,
          revision: p.revision,
          createdAt: p.createdAt.toISOString(),
          updatedAt: p.updatedAt.toISOString(),
          originalAsset: asset
            ? {
                id: asset.id,
                originalFilename: asset.originalFilename,
                detectedMime: asset.detectedMime,
                byteSize: asset.byteSize,
                width: asset.width,
                height: asset.height,
                thumbnailUrl: `/api/assets/${asset.id}/content?variant=${asset.previewFileKey ? 'preview' : 'original'}`,
              }
            : null,
        };
      }),
      recentImages: recentImageRows.map((a) => ({
        id: a.id,
        purpose: a.purpose,
        originalFilename: a.originalFilename,
        detectedMime: a.detectedMime,
        byteSize: a.byteSize,
        width: a.width,
        height: a.height,
        hasTransparency: a.hasTransparency,
        hasPreview: Boolean(a.previewFileKey),
        thumbnailUrl: `/api/assets/${a.id}/content?variant=${a.previewFileKey ? 'preview' : 'original'}`,
        contentUrl: `/api/assets/${a.id}/content?variant=original`,
        createdAt: a.createdAt.toISOString(),
      })),
      favoriteTools: favoriteRows.map((f) => ({
        toolSlug: f.toolSlug,
        createdAt: f.createdAt.toISOString(),
      })),
      recentTools: historyRows.map((h) => ({
        toolSlug: h.toolSlug,
        usageCount: h.usageCount,
        lastUsedAt: h.lastUsedAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error('[api/dashboard] GET failed:', err instanceof Error ? err.message : 'unknown');
    return privateJson(
      { code: 'DASHBOARD_LOAD_FAILED', error: 'Could not load dashboard summary.' },
      500
    );
  }
}
