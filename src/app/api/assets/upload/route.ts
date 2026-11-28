import { NextRequest } from 'next/server';
import { mediaAssets } from '@/db/schema';
import { privateJson, requireAuthenticatedDb } from '@/lib/cloud/http';
import {
  deletePrivateFilesWithRecovery,
  uploadPrivateBufferToUploadthing,
} from '@/lib/storage/uploadthing';
import { detectSignature } from '@/lib/image/signatures';
import {
  assetPurposeSchema,
  sanitizeStoredFilename,
  validateCloudUploadConstraints,
} from '@/lib/cloud/validation';

export const dynamic = 'force-dynamic';

function parseOptionalInt(value: FormDataEntryValue | null): number | null {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 20000 ? parsed : null;
}

export async function POST(req: NextRequest) {
  const guard = await requireAuthenticatedDb(req, {
    requireStorage: true,
    checkOrigin: true,
  });
  if (!guard.ok) return guard.response;

  const { user, db } = guard;

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return privateJson({ code: 'INVALID_BODY', error: 'Expected multipart/form-data upload.' }, 400);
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

  const check = validateCloudUploadConstraints({
    detectedFormat: sig.format,
    byteSize: bytes.byteLength,
    purpose,
    width: width ?? sig.headerWidth ?? null,
    height: height ?? sig.headerHeight ?? null,
  });

  if (!sig.valid || !check.allowed) {
    return privateJson(
      {
        code: check.code ?? 'UNSUPPORTED_FORMAT',
        error:
          check.message ||
          'Unsupported or invalid image file. Supported cloud formats: JPEG, PNG, WebP, GIF, BMP, AVIF, and HEIC.',
      },
      400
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
    });
    if (pSig.valid && pCheck.allowed && (pSig.format === 'png' || pSig.format === 'jpeg' || pSig.format === 'webp')) {
      previewBytes = pBytes;
      previewMime = pSig.mime;
    }
  }

  const safeFilename = sanitizeStoredFilename(rawFile.name);
  const uploadedKeys: string[] = [];

  try {
    const primaryUpload = await uploadPrivateBufferToUploadthing({
      bytes,
      fileName: safeFilename,
      mimeType: sig.mime,
    });
    uploadedKeys.push(primaryUpload.key);

    let previewKey: string | null = null;
    if (previewBytes && previewMime) {
      const ext = previewMime === 'image/png' ? 'png' : previewMime === 'image/webp' ? 'webp' : 'jpg';
      const previewUpload = await uploadPrivateBufferToUploadthing({
        bytes: previewBytes,
        fileName: `preview-${safeFilename}.${ext}`,
        mimeType: previewMime,
      });
      previewKey = previewUpload.key;
      uploadedKeys.push(previewUpload.key);
    }

    const [created] = await db
      .insert(mediaAssets)
      .values({
        ownerId: user.id,
        purpose,
        providerFileKey: primaryUpload.key,
        previewFileKey: previewKey,
        originalFilename: safeFilename,
        detectedMime: sig.mime,
        byteSize: bytes.byteLength,
        width: width ?? sig.headerWidth ?? null,
        height: height ?? sig.headerHeight ?? null,
        hasTransparency: hasTransparency || sig.hasAlphaHeader,
        status: 'ready',
      })
      .returning();

    return privateJson(
      {
        asset: {
          id: created.id,
          purpose: created.purpose,
          originalFilename: created.originalFilename,
          detectedMime: created.detectedMime,
          byteSize: created.byteSize,
          width: created.width,
          height: created.height,
          hasTransparency: created.hasTransparency,
          hasPreview: Boolean(created.previewFileKey),
          thumbnailUrl: `/api/assets/${created.id}/content?variant=${created.previewFileKey ? 'preview' : 'original'}`,
          contentUrl: `/api/assets/${created.id}/content?variant=original`,
          referencingProjects: [],
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      },
      201
    );
  } catch (err) {
    // Roll back any already-uploaded Uploadthing files if DB insert or secondary upload fails
    if (uploadedKeys.length > 0) {
      await deletePrivateFilesWithRecovery({
        ownerId: user.id,
        keys: uploadedKeys,
        reason: 'upload_route_rollback',
      });
    }
    const message = err instanceof Error ? err.message : 'Upload failed.';
    if (message === 'PRIVATE_STORAGE_PLAN_REQUIRED') {
      return privateJson(
        {
          code: 'PRIVATE_STORAGE_UNAVAILABLE',
          error:
            'Private cloud storage requires a paid Uploadthing plan. Public fallback is disabled to protect your images.',
        },
        503
      );
    }
    return privateJson(
      {
        code: 'UPLOAD_FAILED',
        error:
          message === 'STORAGE_NOT_CONFIGURED'
            ? 'Cloud storage is not configured.'
            : 'Could not store your image. Please try again.',
      },
      message === 'STORAGE_NOT_CONFIGURED' ? 503 : 500
    );
  }
}
