import { randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server';
import { and, eq, sql } from 'drizzle-orm';
import { mediaAssets } from '@/db/schema';
import {
  getConfiguredUserStorageQuotaBytes,
  getMaxCloudUploadBytes,
} from '@/lib/cloud/env';
import { privateJson, requireAuthenticatedDb } from '@/lib/cloud/http';
import { RATE_LIMIT_POLICIES } from '@/lib/cloud/rateLimit';
import {
  deletePrivateFilesWithRecovery,
  uploadEncryptedBinaryToUploadthing,
} from '@/lib/storage/uploadthing';
import { encryptServerAssetBytes } from '@/lib/storage/assetEncryption';
import { detectSignature } from '@/lib/image/signatures';
import {
  assetPurposeSchema,
  sanitizeStoredFilename,
  validateCloudUploadConstraints,
} from '@/lib/cloud/validation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function parseOptionalInt(value: FormDataEntryValue | null): number | null {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 20000 ? parsed : null;
}

function parseIdempotencyKey(req: NextRequest, formData: FormData): string | null {
  const headerKey = req.headers.get('x-idempotency-key')?.trim();
  const fieldVal = formData.get('idempotencyKey');
  const formKey = typeof fieldVal === 'string' ? fieldVal.trim() : '';
  const raw = headerKey || formKey;
  if (!raw || raw.length < 8 || raw.length > 128) return null;
  if (!/^[a-zA-Z0-9._:-]+$/.test(raw)) return null;
  return raw;
}

function formatAssetDto(asset: typeof mediaAssets.$inferSelect) {
  return {
    id: asset.id,
    purpose: asset.purpose,
    originalFilename: asset.originalFilename,
    detectedMime: asset.detectedMime,
    byteSize: asset.byteSize,
    encryptedByteSize: asset.encryptedByteSize ?? asset.byteSize,
    storageMode: asset.storageMode,
    width: asset.width,
    height: asset.height,
    hasTransparency: asset.hasTransparency,
    hasPreview: Boolean(asset.previewFileKey),
    thumbnailUrl: `/api/assets/${asset.id}/content?variant=${asset.previewFileKey ? 'preview' : 'original'}`,
    contentUrl: `/api/assets/${asset.id}/content?variant=original`,
    referencingProjects: [],
    createdAt: asset.createdAt.toISOString(),
    updatedAt: asset.updatedAt.toISOString(),
  };
}

export async function POST(req: NextRequest) {
  const guard = await requireAuthenticatedDb(req, {
    requireStorage: true,
    requireEncryption: true,
    checkOrigin: true,
    rateLimit: RATE_LIMIT_POLICIES.assetUpload,
  });
  if (!guard.ok) return guard.response;

  const { user, db } = guard;

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return privateJson({ code: 'INVALID_BODY', error: 'Expected multipart/form-data upload.' }, 400);
  }

  const idempotencyKey = parseIdempotencyKey(req, formData);
  if (idempotencyKey) {
    try {
      const [existing] = await db
        .select()
        .from(mediaAssets)
        .where(
          and(
            eq(mediaAssets.ownerId, user.id),
            eq(mediaAssets.idempotencyKey, idempotencyKey),
            eq(mediaAssets.status, 'ready')
          )
        )
        .limit(1);
      if (existing) {
        return privateJson({ asset: formatAssetDto(existing), deduplicated: true }, 200);
      }
    } catch {
      // Proceed if idempotency column is not yet migrated
    }
  }

  const rawFile = formData.get('file');
  if (!(rawFile instanceof File)) {
    return privateJson({ code: 'MISSING_FILE', error: 'Image file is required.' }, 400);
  }

  const purposeParse = assetPurposeSchema.safeParse(formData.get('purpose') ?? 'original');
  if (!purposeParse.success) {
    return privateJson({ code: 'INVALID_PURPOSE', error: 'Invalid asset purpose.' }, 400);
  }
  const purpose = purposeParse.data;

  const width = parseOptionalInt(formData.get('width'));
  const height = parseOptionalInt(formData.get('height'));
  const hasTransparency = formData.get('hasTransparency') === 'true';

  const bytes = new Uint8Array(await rawFile.arrayBuffer());
  const sig = detectSignature(bytes);
  const maxFileBytes = getMaxCloudUploadBytes();

  const check = validateCloudUploadConstraints({
    detectedFormat: sig.format,
    byteSize: bytes.byteLength,
    purpose,
    width: width ?? sig.headerWidth ?? null,
    height: height ?? sig.headerHeight ?? null,
    maxFileBytes,
  });

  if (!sig.valid || !check.allowed) {
    return privateJson(
      {
        code: check.code ?? 'UNSUPPORTED_FORMAT',
        maxUploadBytes: maxFileBytes,
        error:
          check.message ||
          'Unsupported or invalid image file. Supported cloud formats: JPEG, PNG, WebP, GIF, BMP, AVIF, and HEIC.',
      },
      check.code === 'FILE_TOO_LARGE' ? 413 : 400
    );
  }

  // Optional browser-generated preview (used for HEIC thumbnails in My Images / My Projects)
  const rawPreview = formData.get('previewFile');
  let previewBytes: Uint8Array | null = null;
  let previewMime: string | null = null;
  if (rawPreview instanceof File && rawPreview.size > 0) {
    const pBytes = new Uint8Array(await rawPreview.arrayBuffer());
    const pSig = detectSignature(pBytes);
    const pCheck = validateCloudUploadConstraints({
      detectedFormat: pSig.format,
      byteSize: pBytes.byteLength,
      purpose: 'preview',
      maxFileBytes: Math.min(maxFileBytes, 2 * 1024 * 1024),
    });
    if (
      pSig.valid &&
      pCheck.allowed &&
      (pSig.format === 'png' || pSig.format === 'jpeg' || pSig.format === 'webp')
    ) {
      previewBytes = pBytes;
      previewMime = pSig.mime;
    }
  }

  // Enforce optional application-level per-user storage quota when configured
  const quotaBytes = getConfiguredUserStorageQuotaBytes();
  if (quotaBytes !== null) {
    const [usageRow] = await db
      .select({
        usedBytes: sql<number>`coalesce(sum(coalesce(${mediaAssets.encryptedByteSize}, ${mediaAssets.byteSize}) + coalesce(${mediaAssets.previewEncryptedByteSize}, 0)), 0)::bigint`,
      })
      .from(mediaAssets)
      .where(and(eq(mediaAssets.ownerId, user.id), eq(mediaAssets.status, 'ready')));

    const currentUsed = Number(usageRow?.usedBytes ?? 0);
    const incomingEstimate = bytes.byteLength + (previewBytes?.byteLength ?? 0) + 64;
    if (currentUsed + incomingEstimate > quotaBytes) {
      return privateJson(
        {
          code: 'STORAGE_QUOTA_EXCEEDED',
          usedBytes: currentUsed,
          quotaBytes,
          error: 'This upload exceeds your configured account storage limit.',
        },
        413
      );
    }
  }

  const safeFilename = sanitizeStoredFilename(rawFile.name);
  // Pre-allocate asset UUID so immutable assetId + ownerId + variant are cryptographically bound in GCM AAD
  const assetId = randomUUID();
  const uploadedKeys: string[] = [];

  try {
    const primaryEnvelope = encryptServerAssetBytes(bytes, {
      assetId,
      ownerId: user.id,
      variant: 'original',
    });

    const primaryUpload = await uploadEncryptedBinaryToUploadthing({
      encryptedBytes: primaryEnvelope.encryptedPayload,
    });
    uploadedKeys.push(primaryUpload.key);

    let previewKey: string | null = null;
    let previewEnvelope: ReturnType<typeof encryptServerAssetBytes> | null = null;
    if (previewBytes && previewMime) {
      previewEnvelope = encryptServerAssetBytes(previewBytes, {
        assetId,
        ownerId: user.id,
        variant: 'preview',
      });
      const previewUpload = await uploadEncryptedBinaryToUploadthing({
        encryptedBytes: previewEnvelope.encryptedPayload,
      });
      previewKey = previewUpload.key;
      uploadedKeys.push(previewUpload.key);
    }

    const [created] = await db
      .insert(mediaAssets)
      .values({
        id: assetId,
        ownerId: user.id,
        purpose,
        providerFileKey: primaryUpload.key,
        previewFileKey: previewKey,
        originalFilename: safeFilename,
        detectedMime: sig.mime,
        byteSize: bytes.byteLength,
        encryptedByteSize: primaryEnvelope.encryptedByteSize,
        width: width ?? sig.headerWidth ?? null,
        height: height ?? sig.headerHeight ?? null,
        hasTransparency: hasTransparency || sig.hasAlphaHeader,
        storageMode: 'encrypted-v1',
        encryptionVersion: primaryEnvelope.encryptionVersion,
        keyVersion: primaryEnvelope.keyVersion,
        wrappedDek: primaryEnvelope.wrappedDek,
        encryptionNonce: primaryEnvelope.encryptionNonce,
        encryptionAuthTag: primaryEnvelope.encryptionAuthTag,
        previewMime: previewEnvelope ? previewMime : null,
        previewEncryptedByteSize: previewEnvelope?.encryptedByteSize ?? null,
        previewWrappedDek: previewEnvelope?.wrappedDek ?? null,
        previewEncryptionNonce: previewEnvelope?.encryptionNonce ?? null,
        previewEncryptionAuthTag: previewEnvelope?.encryptionAuthTag ?? null,
        idempotencyKey,
        status: 'ready',
      })
      .returning();

    return privateJson({ asset: formatAssetDto(created) }, 201);
  } catch (err) {
    // Roll back any already-uploaded Uploadthing objects if encryption, secondary upload, or DB insert fails
    if (uploadedKeys.length > 0) {
      await deletePrivateFilesWithRecovery({
        ownerId: user.id,
        keys: uploadedKeys,
        reason: 'upload_route_rollback',
      });
    }
    const message = err instanceof Error ? err.message : 'Upload failed.';
    if (message === 'ENCRYPTION_NOT_CONFIGURED') {
      return privateJson(
        {
          code: 'ENCRYPTION_NOT_CONFIGURED',
          error:
            'Encrypted cloud storage is not configured on the server. Guest editing remains available.',
        },
        503
      );
    }
    if (message === 'STORAGE_BINARY_TYPE_REJECTED') {
      return privateJson(
        {
          code: 'STORAGE_BINARY_TYPE_REJECTED',
          error:
            'The storage provider rejected encrypted binary uploads. Plaintext fallback is disabled to protect your images.',
        },
        502
      );
    }
    if (message === 'STORAGE_AUTH_INVALID') {
      return privateJson(
        {
          code: 'STORAGE_AUTH_INVALID',
          error: 'Cloud storage credentials could not be authenticated. Please check UPLOADTHING_TOKEN.',
        },
        503
      );
    }
    if (message.startsWith('UPLOADTHING_ERROR:')) {
      const rest = message.slice('UPLOADTHING_ERROR:'.length);
      const colonIdx = rest.indexOf(':');
      const rawCode = colonIdx >= 0 ? rest.slice(0, colonIdx) : rest;
      const rawDetail = colonIdx >= 0 ? rest.slice(colonIdx + 1) : '';
      const reasonCode = rawCode.replace(/[^A-Z0-9_]/gi, '');
      return privateJson(
        {
          code: 'UPLOAD_FAILED',
          reason: reasonCode || 'UPSTREAM_ERROR',
          ...(process.env.NODE_ENV !== 'production' && rawDetail ? { devDetail: rawDetail } : {}),
          error: 'Could not store your encrypted image with cloud storage. Please try again.',
        },
        502
      );
    }
    return privateJson(
      {
        code: 'UPLOAD_FAILED',
        error:
          message === 'STORAGE_NOT_CONFIGURED'
            ? 'Cloud storage is not configured.'
            : 'Could not store your encrypted image. Please try again.',
      },
      message === 'STORAGE_NOT_CONFIGURED' ? 503 : 500
    );
  }
}
