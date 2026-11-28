import { z } from 'zod';
import {
  EDITOR_STATE_SCHEMA_VERSION,
  persistedEditorStateSchema,
  type ValidatedPersistedEditorState,
} from '@/lib/image/editorState';
import { MAX_FILE_BYTES, MAX_PIXELS } from '@/lib/image/signatures';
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

export const MAX_CLOUD_ASSET_BYTES = Math.min(MAX_FILE_BYTES, 25 * 1024 * 1024); // 25 MB per cloud file
export const MAX_WATERMARK_ASSET_BYTES = 8 * 1024 * 1024; // 8 MB for watermark overlay logos
export const MAX_PREVIEW_ASSET_BYTES = 10 * 1024 * 1024; // 10 MB for HEIC browser preview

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

export interface CloudUploadCheckInput {
  detectedFormat: ImageInputFormat | 'unknown';
  byteSize: number;
  purpose: 'original' | 'watermark' | 'preview';
  width?: number | null;
  height?: number | null;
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

  const maxBytes =
    input.purpose === 'watermark'
      ? MAX_WATERMARK_ASSET_BYTES
      : input.purpose === 'preview'
        ? MAX_PREVIEW_ASSET_BYTES
        : MAX_CLOUD_ASSET_BYTES;

  if (input.byteSize > maxBytes) {
    return {
      allowed: false,
      code: 'FILE_TOO_LARGE',
      message: `File exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB cloud upload limit.`,
    };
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
