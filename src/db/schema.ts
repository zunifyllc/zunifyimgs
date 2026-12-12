import {
  boolean,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { EditorSnapshot } from '@/lib/image/editorState';

export type MediaAssetPurpose = 'original' | 'watermark' | 'preview' | 'avatar';
export type MediaAssetStatus = 'pending' | 'ready' | 'failed' | 'deleting';
export type MediaStorageMode = 'encrypted-v1' | 'legacy-private';
export type StorageCleanupStatus = 'pending' | 'processing' | 'completed' | 'failed';
export type PreferredLanguage = 'en' | 'es';
export type PreferredTheme = 'system' | 'light' | 'dark';

export interface PersistedEditorState extends EditorSnapshot {
  schemaVersion: number;
}

/**
 * Private user media assets stored in Uploadthing.
 * Stores stable provider file keys and wrapped per-object encryption metadata (AES-256-GCM)
 * rather than expiring URLs or plaintext keys.
 * Unique constraint (id, owner_id) enables composite FK ownership checks from `projects` and `user_profiles`.
 */
export const mediaAssets = pgTable(
  'media_assets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerId: text('owner_id').notNull(),
    purpose: text('purpose').$type<MediaAssetPurpose>().notNull(),
    providerFileKey: text('provider_file_key').notNull(),
    previewFileKey: text('preview_file_key'),
    originalFilename: text('original_filename').notNull(),
    detectedMime: text('detected_mime').notNull(),
    byteSize: integer('byte_size').notNull(),
    encryptedByteSize: integer('encrypted_byte_size'),
    width: integer('width'),
    height: integer('height'),
    hasTransparency: boolean('has_transparency').notNull().default(false),
    storageMode: text('storage_mode').$type<MediaStorageMode>().notNull().default('legacy-private'),
    encryptionVersion: integer('encryption_version'),
    keyVersion: text('key_version'),
    wrappedDek: text('wrapped_dek'),
    encryptionNonce: text('encryption_nonce'),
    encryptionAuthTag: text('encryption_auth_tag'),
    previewMime: text('preview_mime'),
    previewEncryptedByteSize: integer('preview_encrypted_byte_size'),
    previewWrappedDek: text('preview_wrapped_dek'),
    previewEncryptionNonce: text('preview_encryption_nonce'),
    previewEncryptionAuthTag: text('preview_encryption_auth_tag'),
    idempotencyKey: text('idempotency_key'),
    status: text('status').$type<MediaAssetStatus>().notNull().default('pending'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('media_assets_id_owner_uq').on(table.id, table.ownerId),
    uniqueIndex('media_assets_provider_file_key_uidx').on(table.providerFileKey),
    uniqueIndex('media_assets_owner_idempotency_uidx').on(table.ownerId, table.idempotencyKey),
    index('media_assets_owner_created_idx').on(table.ownerId, table.createdAt),
    index('media_assets_owner_status_idx').on(table.ownerId, table.status),
    index('media_assets_owner_purpose_idx').on(table.ownerId, table.purpose, table.status),
  ]
);

/**
 * Editable Photo Editor projects owned by a Neon Auth user.
 * Composite foreign keys enforce that referenced original and watermark assets
 * belong to the exact same owner and cannot be silently deleted while referenced.
 */
export const projects = pgTable(
  'projects',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerId: text('owner_id').notNull(),
    title: text('title').notNull(),
    originalAssetId: uuid('original_asset_id').notNull(),
    watermarkAssetId: uuid('watermark_asset_id'),
    schemaVersion: integer('schema_version').notNull().default(1),
    editorState: jsonb('editor_state').$type<PersistedEditorState>().notNull(),
    revision: integer('revision').notNull().default(1),
    idempotencyKey: text('idempotency_key'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('projects_owner_updated_idx').on(table.ownerId, table.updatedAt),
    index('projects_original_asset_idx').on(table.originalAssetId),
    index('projects_watermark_asset_idx').on(table.watermarkAssetId),
    uniqueIndex('projects_owner_idempotency_uidx').on(table.ownerId, table.idempotencyKey),
    foreignKey({
      name: 'projects_original_asset_owner_fk',
      columns: [table.originalAssetId, table.ownerId],
      foreignColumns: [mediaAssets.id, mediaAssets.ownerId],
    }).onDelete('restrict'),
    foreignKey({
      name: 'projects_watermark_asset_owner_fk',
      columns: [table.watermarkAssetId, table.ownerId],
      foreignColumns: [mediaAssets.id, mediaAssets.ownerId],
    }).onDelete('restrict'),
  ]
);

/**
 * Recoverable cleanup queue for Uploadthing keys when a storage deletion fails
 * or an upload is abandoned before database finalization.
 * Includes retry scheduling and distributed lock columns for safe Vercel Cron execution.
 */
export const storageCleanupJobs = pgTable(
  'storage_cleanup_jobs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerId: text('owner_id').notNull(),
    providerFileKey: text('provider_file_key').notNull(),
    reason: text('reason').notNull(),
    attempts: integer('attempts').notNull().default(0),
    lastError: text('last_error'),
    status: text('status').$type<StorageCleanupStatus>().notNull().default('pending'),
    nextRetryAt: timestamp('next_retry_at', { withTimezone: true }),
    lockedAt: timestamp('locked_at', { withTimezone: true }),
    lockedBy: text('locked_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('storage_cleanup_status_idx').on(table.status, table.createdAt),
    index('storage_cleanup_retry_idx').on(table.status, table.nextRetryAt),
    uniqueIndex('storage_cleanup_provider_key_uidx').on(table.providerFileKey),
  ]
);

/**
 * Application-specific user profile & preferences linked to Neon Auth user ID.
 */
export const userProfiles = pgTable(
  'user_profiles',
  {
    userId: text('user_id').primaryKey(),
    fullName: text('full_name').notNull().default(''),
    displayName: text('display_name').notNull().default(''),
    bio: text('bio').notNull().default(''),
    country: text('country').notNull().default(''),
    avatarAssetId: uuid('avatar_asset_id'),
    preferredLanguage: text('preferred_language').$type<PreferredLanguage>().notNull().default('en'),
    preferredTheme: text('preferred_theme').$type<PreferredTheme>().notNull().default('system'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('user_profiles_avatar_idx').on(table.avatarAssetId),
    foreignKey({
      name: 'user_profiles_avatar_asset_owner_fk',
      columns: [table.avatarAssetId, table.userId],
      foreignColumns: [mediaAssets.id, mediaAssets.ownerId],
    }).onDelete('restrict'),
  ]
);

/**
 * Authenticated user's favorited image tools (validated against TOOL_REGISTRY slugs).
 */
export const favoriteTools = pgTable(
  'favorite_tools',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerId: text('owner_id').notNull(),
    toolSlug: text('tool_slug').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('favorite_tools_owner_slug_uidx').on(table.ownerId, table.toolSlug),
    index('favorite_tools_owner_created_idx').on(table.ownerId, table.createdAt),
  ]
);

/**
 * Privacy-preserving recent tool usage history.
 * Stores ONLY tool_slug, owner_id, usage_count, and timestamps — NEVER filenames, bytes, or EXIF.
 */
export const toolHistory = pgTable(
  'tool_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerId: text('owner_id').notNull(),
    toolSlug: text('tool_slug').notNull(),
    usageCount: integer('usage_count').notNull().default(1),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('tool_history_owner_slug_uidx').on(table.ownerId, table.toolSlug),
    index('tool_history_owner_last_used_idx').on(table.ownerId, table.lastUsedAt),
  ]
);

/**
 * Distributed server-side rate-limit buckets persisted in Neon PostgreSQL for Vercel serverless compatibility.
 */
export const rateLimitBuckets = pgTable(
  'rate_limit_buckets',
  {
    bucketKey: text('bucket_key').primaryKey(),
    count: integer('count').notNull().default(1),
    windowStart: timestamp('window_start', { withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('rate_limit_buckets_expires_idx').on(table.expiresAt)]
);

/**
 * Non-PII audit log of completed/requested account deletions (stores opaque user ID + counts only).
 */
export const accountDeletionRequests = pgTable(
  'account_deletion_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerId: text('owner_id').notNull(),
    status: text('status').$type<'processing' | 'completed' | 'partial'>().notNull().default('processing'),
    projectsDeleted: integer('projects_deleted').notNull().default(0),
    assetsQueued: integer('assets_queued').notNull().default(0),
    reason: text('reason'),
    requestedAt: timestamp('requested_at', { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (table) => [index('account_deletion_requests_owner_idx').on(table.ownerId, table.requestedAt)]
);

export type MediaAssetRow = typeof mediaAssets.$inferSelect;
export type ProjectRow = typeof projects.$inferSelect;
export type StorageCleanupJobRow = typeof storageCleanupJobs.$inferSelect;
export type UserProfileRow = typeof userProfiles.$inferSelect;
export type FavoriteToolRow = typeof favoriteTools.$inferSelect;
export type ToolHistoryRow = typeof toolHistory.$inferSelect;
export type RateLimitBucketRow = typeof rateLimitBuckets.$inferSelect;
export type AccountDeletionRequestRow = typeof accountDeletionRequests.$inferSelect;
