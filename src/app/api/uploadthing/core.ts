import 'server-only';

import { createUploadthing, type FileRouter } from 'uploadthing/next';
import { UploadThingError } from 'uploadthing/server';
import { z } from 'zod';
import { getServerUser } from '@/lib/auth/server';
import { getDb } from '@/db';
import { mediaAssets } from '@/db/schema';
import {
  createPrivateSignedUrl,
  deletePrivateFilesWithRecovery,
  getUTApi,
} from '@/lib/storage/uploadthing';
import { detectSignature } from '@/lib/image/signatures';
import { sanitizeStoredFilename, validateCloudUploadConstraints } from '@/lib/cloud/validation';

const f = createUploadthing();

const uploadInputSchema = z.object({
  purpose: z.enum(['original', 'watermark']).default('original'),
  width: z.number().int().min(1).max(20000).optional(),
  height: z.number().int().min(1).max(20000).optional(),
  hasTransparency: z.boolean().optional().default(false),
});

/**
 * Uploadthing v7 FileRouter for private ZunifyImage assets.
 * Every route enforces server-side Neon Auth verification, private ACL,
 * binary magic-byte inspection, and idempotent database recording.
 */
export const zunifyUploadRouter = {
  privateImageUpload: f({
    image: { maxFileSize: '32MB', maxFileCount: 1, acl: 'private' },
    blob: { maxFileSize: '32MB', maxFileCount: 1, acl: 'private' },
  })
    .input(uploadInputSchema)
    .middleware(async ({ input }) => {
      const user = await getServerUser();
      if (!user) {
        throw new UploadThingError({ code: 'FORBIDDEN', message: 'Sign in required to upload.' });
      }
      const db = getDb();
      if (!db) {
        throw new UploadThingError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Database is not configured.',
        });
      }
      return {
        ownerId: user.id,
        purpose: input.purpose,
        width: input.width ?? null,
        height: input.height ?? null,
        hasTransparency: input.hasTransparency ?? false,
      };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      const db = getDb();
      const utapi = getUTApi();
      if (!db || !utapi) {
        throw new UploadThingError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Cloud storage or database unavailable.',
        });
      }

      // Enforce private ACL explicitly
      try {
        await utapi.updateACL(file.key, 'private');
      } catch {
        // Ignore if app already enforces private ACL globally
      }

      // Verify uploaded binary magic bytes via short-lived signed fetch (reject SVG / non-image spoofing)
      try {
        const signedUrl = await createPrivateSignedUrl(file.key, 60);
        const res = await fetch(signedUrl, {
          headers: { Range: 'bytes=0-65535' },
          cache: 'no-store',
        });
        if (!res.ok) {
          throw new Error(`Could not inspect uploaded file bytes (HTTP ${res.status})`);
        }
        const headerBytes = new Uint8Array(await res.arrayBuffer());
        const sig = detectSignature(headerBytes);
        const check = validateCloudUploadConstraints({
          detectedFormat: sig.format,
          byteSize: file.size,
          purpose: metadata.purpose,
          width: metadata.width ?? sig.headerWidth ?? null,
          height: metadata.height ?? sig.headerHeight ?? null,
        });

        if (!sig.valid || !check.allowed) {
          await deletePrivateFilesWithRecovery({
            ownerId: metadata.ownerId,
            keys: [file.key],
            reason: `invalid_upload:${check.code ?? sig.format}`,
          });
          throw new UploadThingError({
            code: 'BAD_REQUEST',
            message: check.message || 'Uploaded file failed binary image verification.',
          });
        }

        const safeName = sanitizeStoredFilename(file.name);
        const [inserted] = await db
          .insert(mediaAssets)
          .values({
            ownerId: metadata.ownerId,
            purpose: metadata.purpose,
            providerFileKey: file.key,
            originalFilename: safeName,
            detectedMime: sig.mime,
            byteSize: file.size,
            width: metadata.width ?? sig.headerWidth ?? null,
            height: metadata.height ?? sig.headerHeight ?? null,
            hasTransparency: metadata.hasTransparency || sig.hasAlphaHeader,
            status: 'ready',
          })
          .onConflictDoUpdate({
            target: mediaAssets.providerFileKey,
            set: {
              status: 'ready',
              updatedAt: new Date(),
            },
          })
          .returning({ id: mediaAssets.id });

        return {
          assetId: inserted.id,
          detectedMime: sig.mime,
        };
      } catch (err) {
        if (err instanceof UploadThingError) throw err;
        await deletePrivateFilesWithRecovery({
          ownerId: metadata.ownerId,
          keys: [file.key],
          reason: 'upload_complete_db_failure',
        });
        throw new UploadThingError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Upload could not be finalized and was rolled back.',
        });
      }
    }),
} satisfies FileRouter;

export type ZunifyUploadRouter = typeof zunifyUploadRouter;
