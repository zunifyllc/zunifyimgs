import { randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server';
import { and, eq, sql } from 'drizzle-orm';
import { mediaAssets, userProfiles } from '@/db/schema';
import {
  getConfiguredUserStorageQuotaBytes,
  getMaxCloudUploadBytes,
} from '@/lib/cloud/env';
import { privateJson, requireAuthenticatedDb } from '@/lib/cloud/http';
import { RATE_LIMIT_POLICIES } from '@/lib/cloud/rateLimit';
import {
  sanitizeStoredFilename,
  validateCloudUploadConstraints,
} from '@/lib/cloud/validation';
import { detectSignature } from '@/lib/image/signatures';
import { encryptServerAssetBytes } from '@/lib/storage/assetEncryption';
import {
  deletePrivateFilesWithRecovery,
  uploadEncryptedBinaryToUploadthing,
} from '@/lib/storage/uploadthing';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function parseOptionalDim(value: FormDataEntryValue | null): number | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 && n <= 20000 ? n : null;
}

export async function POST(req: NextRequest) {
  const guard = await requireAuthenticatedDb(req, {
    requireStorage: true,
    requireEncryption: true,
    checkOrigin: true,
    rateLimit: RATE_LIMIT_POLICIES.avatarUpload,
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
    return privateJson({ code: 'MISSING_FILE', error: 'Profile image file is required.' }, 400);
  }

  const width = parseOptionalDim(formData.get('width'));
  const height = parseOptionalDim(formData.get('height'));
  const bytes = new Uint8Array(await rawFile.arrayBuffer());
  const sig = detectSignature(bytes);
  const maxFileBytes = getMaxCloudUploadBytes();

  const check = validateCloudUploadConstraints({
    detectedFormat: sig.format,
    byteSize: bytes.byteLength,
    purpose: 'avatar',
    width: width ?? sig.headerWidth ?? null,
    height: height ?? sig.headerHeight ?? null,
    maxFileBytes,
  });

  if (!sig.valid || !check.allowed) {
    return privateJson(
      {
        code: check.code ?? 'UNSUPPORTED_FORMAT',
        error: check.message || 'Profile picture must be a valid JPEG, PNG, or WebP under 4 MB.',
      },
      check.code === 'FILE_TOO_LARGE' ? 413 : 400
    );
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
    if (currentUsed + bytes.byteLength + 64 > quotaBytes) {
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

  const safeFilename = sanitizeStoredFilename(rawFile.name || 'avatar.png');
  const assetId = randomUUID();
  let uploadedKey: string | null = null;

  try {
    const [existingProfile] = await db
      .select({ avatarAssetId: userProfiles.avatarAssetId })
      .from(userProfiles)
      .where(eq(userProfiles.userId, user.id))
      .limit(1);

    const envelope = encryptServerAssetBytes(bytes, {
      assetId,
      ownerId: user.id,
      variant: 'original',
    });

    const upload = await uploadEncryptedBinaryToUploadthing({
      encryptedBytes: envelope.encryptedPayload,
    });
    uploadedKey = upload.key;

    const [createdAsset] = await db
      .insert(mediaAssets)
      .values({
        id: assetId,
        ownerId: user.id,
        purpose: 'avatar',
        providerFileKey: upload.key,
        previewFileKey: null,
        originalFilename: safeFilename,
        detectedMime: sig.mime,
        byteSize: bytes.byteLength,
        encryptedByteSize: envelope.encryptedByteSize,
        width: width ?? sig.headerWidth ?? null,
        height: height ?? sig.headerHeight ?? null,
        hasTransparency: sig.hasAlphaHeader,
        storageMode: 'encrypted-v1',
        encryptionVersion: envelope.encryptionVersion,
        keyVersion: envelope.keyVersion,
        wrappedDek: envelope.wrappedDek,
        encryptionNonce: envelope.encryptionNonce,
        encryptionAuthTag: envelope.encryptionAuthTag,
        status: 'ready',
      })
      .returning();

    const now = new Date();
    await db
      .insert(userProfiles)
      .values({
        userId: user.id,
        fullName: user.name || '',
        displayName: user.name || '',
        avatarAssetId: createdAsset.id,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: userProfiles.userId,
        set: {
          avatarAssetId: createdAsset.id,
          updatedAt: now,
        },
      });

    // Clean up previous avatar asset if one existed
    const oldAvatarId = existingProfile?.avatarAssetId;
    if (oldAvatarId && oldAvatarId !== createdAsset.id) {
      const [oldAsset] = await db
        .delete(mediaAssets)
        .where(
          and(
            eq(mediaAssets.id, oldAvatarId),
            eq(mediaAssets.ownerId, user.id),
            eq(mediaAssets.purpose, 'avatar')
          )
        )
        .returning({ providerFileKey: mediaAssets.providerFileKey });
      if (oldAsset) {
        await deletePrivateFilesWithRecovery({
          ownerId: user.id,
          keys: [oldAsset.providerFileKey],
          reason: 'avatar_replaced',
        });
      }
    }

    return privateJson(
      {
        avatarAssetId: createdAsset.id,
        avatarUrl: `/api/assets/${createdAsset.id}/content?variant=original`,
      },
      201
    );
  } catch (err) {
    if (uploadedKey) {
      await deletePrivateFilesWithRecovery({
        ownerId: user.id,
        keys: [uploadedKey],
        reason: 'avatar_upload_rollback',
      });
    }
    const message = err instanceof Error ? err.message : 'Upload failed.';
    if (message === 'ENCRYPTION_NOT_CONFIGURED') {
      return privateJson(
        {
          code: 'ENCRYPTION_NOT_CONFIGURED',
          error:
            'Encrypted cloud storage is not configured yet. Your initials avatar will be shown instead.',
        },
        503
      );
    }
    if (message === 'STORAGE_AUTH_INVALID' || message === 'STORAGE_NOT_CONFIGURED') {
      return privateJson(
        {
          code: 'STORAGE_UNAVAILABLE',
          error: 'Cloud image storage is currently unavailable. Your initials avatar will be used instead.',
        },
        503
      );
    }
    return privateJson(
      { code: 'AVATAR_UPLOAD_FAILED', error: 'Could not upload profile picture. Please try again.' },
      502
    );
  }
}

export async function DELETE(req: NextRequest) {
  const guard = await requireAuthenticatedDb(req, {
    checkOrigin: true,
    rateLimit: RATE_LIMIT_POLICIES.profileWrite,
  });
  if (!guard.ok) return guard.response;

  const { user, db } = guard;

  try {
    const [existingProfile] = await db
      .select({ avatarAssetId: userProfiles.avatarAssetId })
      .from(userProfiles)
      .where(eq(userProfiles.userId, user.id))
      .limit(1);

    const avatarAssetId = existingProfile?.avatarAssetId ?? null;

    if (existingProfile) {
      await db
        .update(userProfiles)
        .set({ avatarAssetId: null, updatedAt: new Date() })
        .where(eq(userProfiles.userId, user.id));
    }

    if (avatarAssetId) {
      const [removed] = await db
        .delete(mediaAssets)
        .where(
          and(
            eq(mediaAssets.id, avatarAssetId),
            eq(mediaAssets.ownerId, user.id),
            eq(mediaAssets.purpose, 'avatar')
          )
        )
        .returning({ providerFileKey: mediaAssets.providerFileKey });

      if (removed) {
        await deletePrivateFilesWithRecovery({
          ownerId: user.id,
          keys: [removed.providerFileKey],
          reason: 'avatar_removed',
        });
      }
    }

    return privateJson({ removed: true });
  } catch (err) {
    console.error('[api/account/avatar] DELETE error:', err instanceof Error ? err.message : 'unknown');
    return privateJson(
      { code: 'AVATAR_REMOVE_FAILED', error: 'Could not remove profile picture.' },
      500
    );
  }
}
