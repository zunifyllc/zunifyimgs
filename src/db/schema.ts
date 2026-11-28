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

export type MediaAssetPurpose = 'original' | 'watermark' | 'preview';
export type MediaAssetStatus = 'pending' | 'ready' | 'failed' | 'deleting';
export type StorageCleanupStatus = 'pending' | 'completed' | 'failed';

export interface PersistedEditorState extends EditorSnapshot {
  schemaVersion: number;
}

/**
 * Private user media assets stored in Uploadthing.
 * Stores stable provider file keys rather than expiring download URLs.
 * Unique constraint (id, owner_id) enables composite FK ownership checks from `projects`.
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
    width: integer('width'),
    height: integer('height'),
    hasTransparency: boolean('has_transparency').notNull().default(false),
    status: text('status').$type<MediaAssetStatus>().notNull().default('pending'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('media_assets_id_owner_uq').on(table.id, table.ownerId),
    uniqueIndex('media_assets_provider_file_key_uidx').on(table.providerFileKey),
    index('media_assets_owner_created_idx').on(table.ownerId, table.createdAt),
    index('media_assets_owner_status_idx').on(table.ownerId, table.status),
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
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('storage_cleanup_status_idx').on(table.status, table.createdAt),
    uniqueIndex('storage_cleanup_provider_key_uidx').on(table.providerFileKey),
  ]
);

export type MediaAssetRow = typeof mediaAssets.$inferSelect;
export type ProjectRow = typeof projects.$inferSelect;
export type StorageCleanupJobRow = typeof storageCleanupJobs.$inferSelect;
