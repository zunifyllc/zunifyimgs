import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { mediaAssets } from '@/db/schema';
import { PRIVATE_NO_STORE_HEADERS, privateJson, requireAuthenticatedDb } from '@/lib/cloud/http';
import { uuidSchema } from '@/lib/cloud/validation';
import { decryptServerAssetBytes } from '@/lib/storage/assetEncryption';
import {
  createPrivateSignedUrl,
  fetchUploadthingObjectBytes,
} from '@/lib/storage/uploadthing';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * Authenticated, owner-verified private image delivery route.
 * For `encrypted-v1` assets, retrieves the ciphertext from Uploadthing, verifies the
 * AES-256-GCM authentication tag and immutable owner/asset AAD, and returns decrypted
 * image bytes ONLY after full cryptographic verification succeeds.
 * Preserves backward compatibility with any pre-existing `legacy-private` rows.
 */
export async function GET(req: NextRequest, context: RouteContext) {
  const guard = await requireAuthenticatedDb(req, { requireStorage: true });
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return privateJson({ code: 'INVALID_ID', error: 'Invalid asset ID.' }, 400);
  }

  const { user, db } = guard;
  const [asset] = await db
    .select()
    .from(mediaAssets)
    .where(
      and(
        eq(mediaAssets.id, id),
        eq(mediaAssets.ownerId, user.id),
        eq(mediaAssets.status, 'ready')
      )
    )
    .limit(1);

  if (!asset) {
    // Uniform 404 prevents leaking whether an asset ID belongs to another user or was deleted
    return privateJson({ code: 'ASSET_NOT_FOUND', error: 'Image asset not found.' }, 404);
  }

  const variantParam = req.nextUrl.searchParams.get('variant');
  const usePreview = variantParam === 'preview' && Boolean(asset.previewFileKey);
  const variant = usePreview ? 'preview' : 'original';
  const fileKey = usePreview && asset.previewFileKey ? asset.previewFileKey : asset.providerFileKey;
  const safeName = asset.originalFilename.replace(/["\\\r\n]+/g, '_');

  if (asset.storageMode === 'encrypted-v1') {
    const wrappedDek = usePreview ? asset.previewWrappedDek : asset.wrappedDek;
    const encryptionNonce = usePreview ? asset.previewEncryptionNonce : asset.encryptionNonce;
    const encryptionAuthTag = usePreview ? asset.previewEncryptionAuthTag : asset.encryptionAuthTag;

    if (
      !asset.encryptionVersion ||
      !asset.keyVersion ||
      !wrappedDek ||
      !encryptionNonce ||
      !encryptionAuthTag
    ) {
      return privateJson(
        { code: 'ASSET_INTEGRITY_ERROR', error: 'Encrypted image metadata is incomplete.' },
        502
      );
    }

    try {
      const { bytes: encryptedBytes } = await fetchUploadthingObjectBytes(fileKey, 'encrypted-v1');

      // Full authenticated decryption before emitting a single plaintext byte
      const plaintext = decryptServerAssetBytes(
        encryptedBytes,
        {
          encryptionVersion: asset.encryptionVersion,
          keyVersion: asset.keyVersion,
          wrappedDek,
          encryptionNonce,
          encryptionAuthTag,
        },
        {
          assetId: asset.id,
          ownerId: user.id,
          variant,
        }
      );

      const contentType = usePreview
        ? asset.previewMime || 'image/jpeg'
        : asset.detectedMime || 'application/octet-stream';

      return new NextResponse(new Uint8Array(plaintext), {
        status: 200,
        headers: {
          ...PRIVATE_NO_STORE_HEADERS,
          'Content-Type': contentType,
          'Content-Length': String(plaintext.byteLength),
          'Content-Disposition': `inline; filename="${safeName}"`,
          'X-Content-Type-Options': 'nosniff',
        },
      });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'UNKNOWN';
      if (code === 'ENCRYPTION_NOT_CONFIGURED' || code === 'ENCRYPTION_KEY_UNAVAILABLE') {
        return privateJson(
          {
            code: 'ENCRYPTION_NOT_CONFIGURED',
            error: 'Server encryption key required to decrypt this asset is unavailable.',
          },
          503
        );
      }
      if (code === 'ASSET_DECRYPTION_FAILED' || code === 'UNSUPPORTED_ENCRYPTION_VERSION') {
        return privateJson(
          {
            code: 'ASSET_INTEGRITY_ERROR',
            error: 'Image integrity verification failed. Refusing to deliver corrupted data.',
          },
          502
        );
      }
      return privateJson(
        { code: 'STORAGE_FETCH_FAILED', error: 'Could not retrieve encrypted image from storage.' },
        502
      );
    }
  }

  // Legacy private ACL retrieval path (preserves existing pre-Phase 2 rows safely)
  try {
    const signedUrl = await createPrivateSignedUrl(fileKey, 120);
    const upstream = await fetch(signedUrl, { cache: 'no-store' });
    if (!upstream.ok || !upstream.body) {
      return privateJson(
        { code: 'STORAGE_FETCH_FAILED', error: 'Could not retrieve private image from storage.' },
        502
      );
    }

    const contentType = usePreview
      ? upstream.headers.get('content-type') || 'image/jpeg'
      : asset.detectedMime || upstream.headers.get('content-type') || 'application/octet-stream';

    return new NextResponse(upstream.body, {
      status: 200,
      headers: {
        ...PRIVATE_NO_STORE_HEADERS,
        'Content-Type': contentType,
        'Content-Disposition': `inline; filename="${safeName}"`,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return privateJson(
      { code: 'STORAGE_FETCH_FAILED', error: 'Could not stream private image from storage.' },
      502
    );
  }
}
