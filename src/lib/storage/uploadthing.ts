import 'server-only';

import { UTApi, UTFile } from 'uploadthing/server';
import { getUploadthingToken } from '@/lib/cloud/env';
import { getDb } from '@/db';
import { storageCleanupJobs, type MediaStorageMode } from '@/db/schema';
import {
  ENVELOPE_MAGIC,
  generateOpaqueStorageFilename,
} from '@/lib/storage/encryption';

let cachedApi: UTApi | null = null;
let cachedToken: string | null = null;

const ALLOWED_STORAGE_HOST_SUFFIXES = [
  '.ufs.sh',
  '.utfs.io',
  '.uploadthing.com',
];

const ALLOWED_STORAGE_EXACT_HOSTS = new Set([
  'utfs.io',
  'uploadthing.com',
]);

export function getUTApi(): UTApi | null {
  const token = getUploadthingToken();
  if (!token) return null;

  if (!cachedApi || cachedToken !== token) {
    cachedApi = new UTApi({ token });
    cachedToken = token;
  }
  return cachedApi;
}

/**
 * Validates that a resolved Uploadthing download URL uses HTTPS and belongs to an
 * allowlisted Uploadthing/UFS domain (prevents SSRF against internal or arbitrary hosts).
 */
export function isAllowedUploadthingUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (ALLOWED_STORAGE_EXACT_HOSTS.has(host)) return true;
    return ALLOWED_STORAGE_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
  } catch {
    return false;
  }
}

function extractErrorText(value: unknown, depth = 0): string {
  if (depth > 4 || value == null) return '';
  if (typeof value === 'string') return value;
  if (value instanceof Error) {
    const extra = value as Error & { code?: unknown; data?: unknown; cause?: unknown; status?: unknown };
    return [
      value.name,
      value.message,
      typeof extra.code === 'string' ? extra.code : '',
      typeof extra.status === 'number' ? `HTTP_${extra.status}` : '',
      extractErrorText(extra.data, depth + 1),
      extractErrorText(extra.cause, depth + 1),
    ]
      .filter(Boolean)
      .join(' | ');
  }
  if (typeof value === 'object') {
    const parts: string[] = [];
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (/token|secret|auth|key|cookie|password/i.test(k)) continue;
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        parts.push(`${k}:${String(v)}`);
      } else if (v && typeof v === 'object') {
        const nested = extractErrorText(v, depth + 1);
        if (nested) parts.push(`${k}:{${nested}}`);
      }
    }
    return parts.join(' ');
  }
  return String(value);
}

/**
 * Uploads an application-encrypted binary object (prefixed with ZENC envelope header)
 * to Uploadthing using an opaque random filename and `application/octet-stream`.
 *
 * Compatible with Uploadthing free-tier apps while guaranteeing that plaintext image
 * contents, personal filenames, and owner identifiers NEVER leave the server unencrypted.
 */
export async function uploadEncryptedBinaryToUploadthing(params: {
  encryptedBytes: Uint8Array;
  customId?: string;
}): Promise<{ key: string; size: number; opaqueFileName: string }> {
  const token = getUploadthingToken();
  if (!token) {
    throw new Error('STORAGE_NOT_CONFIGURED');
  }

  // Hard invariant: refuse to upload anything that does not carry the verified ZENC encrypted header.
  if (
    params.encryptedBytes.byteLength < ENVELOPE_MAGIC.length ||
    !Buffer.from(
      params.encryptedBytes.buffer,
      params.encryptedBytes.byteOffset,
      ENVELOPE_MAGIC.length
    ).equals(ENVELOPE_MAGIC)
  ) {
    throw new Error('UNENCRYPTED_UPLOAD_BLOCKED');
  }

  let lastUpstreamStatus: number | null = null;
  let lastUpstreamText = '';
  const observingFetch: typeof fetch = async (input, init) => {
    const res = await fetch(input, init);
    if (!res.ok) {
      lastUpstreamStatus = res.status;
      try {
        lastUpstreamText = (await res.clone().text()).slice(0, 400);
      } catch {
        // ignore clone read errors
      }
    }
    return res;
  };

  const utapi = new UTApi({ token, fetch: observingFetch });
  const opaqueFileName = generateOpaqueStorageFilename();

  const copy = new Uint8Array(params.encryptedBytes.byteLength);
  copy.set(params.encryptedBytes);
  const file = new UTFile([copy.buffer], opaqueFileName, {
    type: 'application/octet-stream',
    customId: params.customId,
  });

  const buildUploadthingError = (rawDetail: string, code = 'UNKNOWN'): Error => {
    const combined = `${rawDetail} ${lastUpstreamStatus ? `HTTP_${lastUpstreamStatus}` : ''} ${lastUpstreamText}`;
    if (
      lastUpstreamStatus === 401 ||
      /invalid token|unauthorized|missing.*token|failed to parse.*token/i.test(combined)
    ) {
      return new Error('STORAGE_AUTH_INVALID');
    }
    if (/file.*type|mime|octet-stream|not allowed/i.test(combined)) {
      return new Error('STORAGE_BINARY_TYPE_REJECTED');
    }
    const safeDetail = combined
      .replace(/https?:\/\/\S+/g, '[url]')
      .replace(/[A-Za-z0-9+/=_-]{36,}/g, '[redacted]')
      .slice(0, 220);
    console.error('[uploadthing] encrypted uploadFiles error:', safeDetail);
    return new Error(`UPLOADTHING_ERROR:${code}:${safeDetail}`);
  };

  try {
    const result = await utapi.uploadFiles(file, { acl: 'public-read' });
    if (result.error || !result.data?.key) {
      throw buildUploadthingError(extractErrorText(result.error), result.error?.code ?? 'UNKNOWN');
    }

    return {
      key: result.data.key,
      size: result.data.size,
      opaqueFileName,
    };
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message === 'STORAGE_AUTH_INVALID' ||
        err.message === 'STORAGE_BINARY_TYPE_REJECTED' ||
        err.message === 'UNENCRYPTED_UPLOAD_BLOCKED' ||
        err.message.startsWith('UPLOADTHING_ERROR:'))
    ) {
      throw err;
    }
    throw buildUploadthingError(extractErrorText(err), 'EXCEPTION');
  }
}

export async function createPrivateSignedUrl(
  providerFileKey: string,
  expiresInSeconds = 120
): Promise<string> {
  const utapi = getUTApi();
  if (!utapi) {
    throw new Error('STORAGE_NOT_CONFIGURED');
  }

  const res = await utapi.generateSignedURL(providerFileKey, {
    expiresIn: expiresInSeconds,
  });

  if (!res?.ufsUrl || !isAllowedUploadthingUrl(res.ufsUrl)) {
    throw new Error('Could not generate valid signed URL for private file.');
  }

  return res.ufsUrl;
}

/**
 * Resolves a trusted Uploadthing HTTPS URL for either an encrypted-v1 object or a legacy private object
 * using only the providerFileKey persisted in Neon PostgreSQL.
 */
export async function resolveTrustedUploadthingDownloadUrl(
  providerFileKey: string,
  storageMode: MediaStorageMode
): Promise<string> {
  const utapi = getUTApi();
  if (!utapi) {
    throw new Error('STORAGE_NOT_CONFIGURED');
  }

  if (storageMode === 'legacy-private') {
    return createPrivateSignedUrl(providerFileKey, 120);
  }

  // Encrypted objects are stored on Uploadthing with public-read ACL and retrieved by server via getFileUrls
  const urlRes = await utapi.getFileUrls([providerFileKey]);
  const directUrl = urlRes?.data?.[0]?.url;
  if (directUrl && isAllowedUploadthingUrl(directUrl)) {
    return directUrl;
  }

  // Fallback to signed URL if app enforces signed access
  return createPrivateSignedUrl(providerFileKey, 120);
}

/**
 * Downloads raw object bytes from Uploadthing using a verified HTTPS URL.
 */
export async function fetchUploadthingObjectBytes(
  providerFileKey: string,
  storageMode: MediaStorageMode
): Promise<{ bytes: Uint8Array; contentType: string | null }> {
  const url = await resolveTrustedUploadthingDownloadUrl(providerFileKey, storageMode);
  const upstream = await fetch(url, { cache: 'no-store' });
  if (!upstream.ok) {
    throw new Error(`STORAGE_FETCH_HTTP_${upstream.status}`);
  }
  const buf = new Uint8Array(await upstream.arrayBuffer());
  return {
    bytes: buf,
    contentType: upstream.headers.get('content-type'),
  };
}

/**
 * Deletes provider keys from Uploadthing. If provider deletion fails, records
 * a recoverable storage_cleanup_jobs entry so cleanup can be retried safely.
 */
export async function deletePrivateFilesWithRecovery(params: {
  ownerId: string;
  keys: string[];
  reason: string;
}): Promise<{ deleted: boolean; queuedForRetry: boolean }> {
  const uniqueKeys = Array.from(new Set(params.keys.filter(Boolean)));
  if (uniqueKeys.length === 0) {
    return { deleted: true, queuedForRetry: false };
  }

  const utapi = getUTApi();
  if (!utapi) {
    await enqueueCleanupJobs(params.ownerId, uniqueKeys, params.reason, 'STORAGE_NOT_CONFIGURED');
    return { deleted: false, queuedForRetry: true };
  }

  try {
    const res = await utapi.deleteFiles(uniqueKeys);
    if (!res.success) {
      await enqueueCleanupJobs(
        params.ownerId,
        uniqueKeys,
        params.reason,
        'Uploadthing deleteFiles returned success=false'
      );
      return { deleted: false, queuedForRetry: true };
    }
    return { deleted: true, queuedForRetry: false };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown deleteFiles error';
    await enqueueCleanupJobs(params.ownerId, uniqueKeys, params.reason, message);
    return { deleted: false, queuedForRetry: true };
  }
}

async function enqueueCleanupJobs(
  ownerId: string,
  keys: string[],
  reason: string,
  errorMessage: string
): Promise<void> {
  const db = getDb();
  if (!db) return;

  const nextRetryAt = new Date(Date.now() + 60 * 1000);
  for (const key of keys) {
    try {
      await db
        .insert(storageCleanupJobs)
        .values({
          ownerId,
          providerFileKey: key,
          reason,
          attempts: 1,
          lastError: errorMessage.slice(0, 500),
          status: 'pending',
          nextRetryAt,
        })
        .onConflictDoUpdate({
          target: storageCleanupJobs.providerFileKey,
          set: {
            lastError: errorMessage.slice(0, 500),
            status: 'pending',
            nextRetryAt,
            lockedAt: null,
            lockedBy: null,
            updatedAt: new Date(),
          },
        });
    } catch {
      // Never throw inside cleanup fallback
    }
  }
}
