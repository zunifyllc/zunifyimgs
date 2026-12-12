import { z } from 'zod';
import {
  EDITOR_STATE_SCHEMA_VERSION,
  persistedEditorStateSchema,
  type ValidatedPersistedEditorState,
} from '@/lib/image/editorState';
import { MAX_FILE_BYTES, MAX_PIXELS } from '@/lib/image/signatures';
import { getToolBySlug } from '@/lib/tools/registry';
import type { ImageInputFormat } from '@/lib/tools/types';

/**
 * Formats allowed for private cloud storage uploads.
 * SVG is explicitly excluded from cloud image storage to avoid active script/markup hosting risks.
 */
export const ALLOWED_CLOUD_UPLOAD_FORMATS: ReadonlySet<ImageInputFormat> = new Set([
  'jpeg',
  'png',
  'webp',
  'gif',
  'bmp',
  'avif',
  'heic',
]);

export const ALLOWED_AVATAR_FORMATS: ReadonlySet<ImageInputFormat> = new Set([
  'jpeg',
  'png',
  'webp',
]);

export const MAX_CLOUD_ASSET_BYTES = Math.min(MAX_FILE_BYTES, 25 * 1024 * 1024); // 25 MB per cloud file
export const MAX_WATERMARK_ASSET_BYTES = 8 * 1024 * 1024; // 8 MB for watermark overlay logos
export const MAX_PREVIEW_ASSET_BYTES = 10 * 1024 * 1024; // 10 MB for HEIC browser preview
export const MAX_AVATAR_ASSET_BYTES = 4 * 1024 * 1024; // 4 MB for user profile avatars
export const MAX_AVATAR_DIMENSION = 2048;

export const uuidSchema = z.string().uuid();

export const projectTitleSchema = z
  .string()
  .trim()
  .min(1, 'Project title is required')
  .max(120, 'Project title must be 120 characters or fewer');

export const createProjectBodySchema = z.object({
  title: projectTitleSchema,
  originalAssetId: uuidSchema,
  watermarkAssetId: uuidSchema.nullable().optional().default(null),
  editorState: persistedEditorStateSchema,
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

export const updateProjectBodySchema = z
  .object({
    title: projectTitleSchema.optional(),
    originalAssetId: uuidSchema.optional(),
    watermarkAssetId: uuidSchema.nullable().optional(),
    editorState: persistedEditorStateSchema.optional(),
    expectedRevision: z.number().int().min(1),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.originalAssetId !== undefined ||
      data.watermarkAssetId !== undefined ||
      data.editorState !== undefined,
    { message: 'At least one project field must be updated' }
  );

export const assetPurposeSchema = z.enum(['original', 'watermark']);

export const preferredLanguageSchema = z.enum(['en', 'es']);
export const preferredThemeSchema = z.enum(['system', 'light', 'dark']);

export const updateProfileBodySchema = z.object({
  fullName: z.string().trim().max(100, 'Full name must be 100 characters or fewer').optional(),
  displayName: z.string().trim().max(60, 'Display name must be 60 characters or fewer').optional(),
  bio: z.string().trim().max(280, 'Biography must be 280 characters or fewer').optional(),
  country: z.string().trim().max(80, 'Country must be 80 characters or fewer').optional(),
  preferredLanguage: preferredLanguageSchema.optional(),
  preferredTheme: preferredThemeSchema.optional(),
});

export const toolSlugSchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .refine((slug) => Boolean(getToolBySlug(slug)), {
    message: 'Unknown tool slug.',
  });

export const bulkDeleteIdsSchema = z.object({
  ids: z.array(uuidSchema).min(1, 'Select at least one item.').max(100, 'Maximum 100 items per bulk action.'),
  forceDeleteProjects: z.boolean().optional().default(false),
});

export const deleteAccountBodySchema = z.object({
  confirmationText: z.string().trim().refine((val) => val === 'DELETE', {
    message: 'Type DELETE to confirm permanent account removal.',
  }),
  reason: z.string().trim().max(240).optional(),
});

export const listSortSchema = z.enum(['newest', 'oldest', 'name']).default('newest');

export interface CloudUploadCheckInput {
  detectedFormat: ImageInputFormat | 'unknown';
  byteSize: number;
  purpose: 'original' | 'watermark' | 'preview' | 'avatar';
  width?: number | null;
  height?: number | null;
  maxFileBytes?: number | null;
}

export interface CloudUploadCheckResult {
  allowed: boolean;
  code?: 'UNSUPPORTED_FORMAT' | 'FILE_TOO_LARGE' | 'ZERO_BYTE' | 'PIXEL_LIMIT';
  message?: string;
}

/**
 * Pure server/client-shared upload validation rule.
 */
export function validateCloudUploadConstraints(
  input: CloudUploadCheckInput
): CloudUploadCheckResult {
  if (input.byteSize <= 0) {
    return { allowed: false, code: 'ZERO_BYTE', message: 'File is empty (0 bytes).' };
  }

  const defaultMaxBytes =
    input.purpose === 'avatar'
      ? MAX_AVATAR_ASSET_BYTES
      : input.purpose === 'watermark'
        ? MAX_WATERMARK_ASSET_BYTES
        : input.purpose === 'preview'
          ? MAX_PREVIEW_ASSET_BYTES
          : MAX_CLOUD_ASSET_BYTES;

  const maxBytes =
    typeof input.maxFileBytes === 'number' && input.maxFileBytes > 0
      ? Math.min(defaultMaxBytes, input.maxFileBytes)
      : defaultMaxBytes;

  if (input.byteSize > maxBytes) {
    const mb = Number((maxBytes / (1024 * 1024)).toFixed(1));
    return {
      allowed: false,
      code: 'FILE_TOO_LARGE',
      message: `File exceeds the ${mb} MB upload limit.`,
    };
  }

  if (input.purpose === 'avatar') {
    if (input.detectedFormat === 'unknown' || !ALLOWED_AVATAR_FORMATS.has(input.detectedFormat)) {
      return {
        allowed: false,
        code: 'UNSUPPORTED_FORMAT',
        message: 'Profile pictures must be JPEG, PNG, or WebP.',
      };
    }
    if (
      (typeof input.width === 'number' && input.width > MAX_AVATAR_DIMENSION) ||
      (typeof input.height === 'number' && input.height > MAX_AVATAR_DIMENSION)
    ) {
      return {
        allowed: false,
        code: 'PIXEL_LIMIT',
        message: `Profile pictures must be ${MAX_AVATAR_DIMENSION}x${MAX_AVATAR_DIMENSION} pixels or smaller.`,
      };
    }
    return { allowed: true };
  }

  if (
    input.detectedFormat === 'unknown' ||
    !ALLOWED_CLOUD_UPLOAD_FORMATS.has(input.detectedFormat)
  ) {
    return {
      allowed: false,
      code: 'UNSUPPORTED_FORMAT',
      message: `Format "${input.detectedFormat}" is not permitted for cloud storage.`,
    };
  }

  if (
    typeof input.width === 'number' &&
    typeof input.height === 'number' &&
    input.width > 0 &&
    input.height > 0 &&
    input.width * input.height > MAX_PIXELS
  ) {
    return {
      allowed: false,
      code: 'PIXEL_LIMIT',
      message: 'Image dimensions exceed the 48 megapixel limit.',
    };
  }

  return { allowed: true };
}

export interface StorageUsageRowInput {
  purpose: string;
  byteSize: number;
  encryptedByteSize: number | null;
  previewEncryptedByteSize: number | null;
}

export interface StorageUsageSummary {
  totalStoredImages: number;
  originalCount: number;
  originalBytes: number;
  watermarkCount: number;
  watermarkBytes: number;
  avatarCount: number;
  avatarBytes: number;
  previewBytes: number;
  plaintextBytesTotal: number;
  encryptedBytesTotal: number;
  encryptionOverheadBytes: number;
  configuredQuotaBytes: number | null;
  availableBytes: number | null;
}

/**
 * Pure DB-backed storage usage calculator.
 * Never invents quotas: `configuredQuotaBytes` and `availableBytes` remain `null`
 * unless an application-level quota is explicitly configured.
 */
export function computeStorageUsageSummary(
  rows: StorageUsageRowInput[],
  configuredQuotaBytes: number | null
): StorageUsageSummary {
  let originalCount = 0;
  let originalBytes = 0;
  let watermarkCount = 0;
  let watermarkBytes = 0;
  let avatarCount = 0;
  let avatarBytes = 0;
  let previewBytes = 0;
  let plaintextBytesTotal = 0;
  let encryptedBytesTotal = 0;

  for (const row of rows) {
    const plain = Math.max(0, Number(row.byteSize) || 0);
    const enc = Math.max(0, Number(row.encryptedByteSize ?? plain) || 0);
    const prevEnc = Math.max(0, Number(row.previewEncryptedByteSize ?? 0) || 0);

    plaintextBytesTotal += plain;
    encryptedBytesTotal += enc + prevEnc;
    previewBytes += prevEnc;

    if (row.purpose === 'original') {
      originalCount += 1;
      originalBytes += enc;
    } else if (row.purpose === 'watermark') {
      watermarkCount += 1;
      watermarkBytes += enc;
    } else if (row.purpose === 'avatar') {
      avatarCount += 1;
      avatarBytes += enc;
    }
  }

  const encryptionOverheadBytes = Math.max(0, encryptedBytesTotal - plaintextBytesTotal - previewBytes);
  const validQuota =
    typeof configuredQuotaBytes === 'number' && configuredQuotaBytes > 0
      ? configuredQuotaBytes
      : null;

  return {
    totalStoredImages: originalCount + watermarkCount + avatarCount,
    originalCount,
    originalBytes,
    watermarkCount,
    watermarkBytes,
    avatarCount,
    avatarBytes,
    previewBytes,
    plaintextBytesTotal,
    encryptedBytesTotal,
    encryptionOverheadBytes,
    configuredQuotaBytes: validQuota,
    availableBytes: validQuota !== null ? Math.max(0, validQuota - encryptedBytesTotal) : null,
  };
}

/**
 * Pure optimistic concurrency rule for project updates.
 */
export function evaluateRevisionConflict(params: {
  currentRevision: number;
  expectedRevision: number;
}): { ok: true; nextRevision: number } | { ok: false; code: 'REVISION_CONFLICT' } {
  if (params.currentRevision !== params.expectedRevision) {
    return { ok: false, code: 'REVISION_CONFLICT' };
  }
  return { ok: true, nextRevision: params.currentRevision + 1 };
}

export interface BlockingProjectSummary {
  id: string;
  title: string;
  role: 'original' | 'watermark' | 'both';
}

/**
 * Pure dependency evaluator for asset deletion.
 */
export function evaluateAssetDeletionDependencies(
  assetId: string,
  ownerProjects: Array<{
    id: string;
    title: string;
    originalAssetId: string;
    watermarkAssetId: string | null;
  }>
): { canDeleteDirectly: boolean; blockingProjects: BlockingProjectSummary[] } {
  const blockingProjects: BlockingProjectSummary[] = [];

  for (const project of ownerProjects) {
    const isOriginal = project.originalAssetId === assetId;
    const isWatermark = project.watermarkAssetId === assetId;
    if (isOriginal && isWatermark) {
      blockingProjects.push({ id: project.id, title: project.title, role: 'both' });
    } else if (isOriginal) {
      blockingProjects.push({ id: project.id, title: project.title, role: 'original' });
    } else if (isWatermark) {
      blockingProjects.push({ id: project.id, title: project.title, role: 'watermark' });
    }
  }

  return {
    canDeleteDirectly: blockingProjects.length === 0,
    blockingProjects,
  };
}

/**
 * Normalizes a persisted editor state so watermarkAssetId and state.watermark stay consistent.
 */
export function normalizeProjectEditorState(
  editorState: ValidatedPersistedEditorState,
  watermarkAssetId: string | null
): ValidatedPersistedEditorState {
  return persistedEditorStateSchema.parse({
    ...editorState,
    schemaVersion: editorState.schemaVersion || EDITOR_STATE_SCHEMA_VERSION,
    watermark: {
      ...editorState.watermark,
      hasImageOverlay: Boolean(editorState.watermark.hasImageOverlay && watermarkAssetId),
      overlayAssetId: editorState.watermark.hasImageOverlay ? watermarkAssetId : null,
    },
  });
}

export function sanitizeStoredFilename(name: string): string {
  const cleaned = name
    .replace(/[\r\n\0/\\]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
  return cleaned || 'image.png';
}

export function computeInitialsFromName(name: string | null | undefined, email: string): string {
  const source = (name && name.trim()) || email.split('@')[0] || 'Z';
  const parts = source
    .replace(/[^a-zA-Z0-9\u00C0-\u024F\s._-]/g, ' ')
    .split(/[\s._-]+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}
