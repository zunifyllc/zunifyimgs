import 'server-only';

import { isServerAssetEncryptionConfigured } from '@/lib/storage/assetEncryption';

export interface CloudServiceStatus {
  database: boolean;
  auth: boolean;
  storage: boolean;
  encryption: boolean;
  cron: boolean;
  allReady: boolean;
  allConfigured: boolean;
  missingEnvVars: string[];
  missingVariables: string[];
  maxUploadBytes: number;
  configuredQuotaBytes: number | null;
}

function readNonEmpty(name: string): string | null {
  const raw = process.env[name];
  if (!raw) return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function getDatabaseUrl(): string | null {
  return readNonEmpty('DATABASE_URL');
}

export function getNeonAuthConfig(): { baseUrl: string; cookieSecret: string } | null {
  const baseUrl = readNonEmpty('NEON_AUTH_BASE_URL');
  const cookieSecret = readNonEmpty('NEON_AUTH_COOKIE_SECRET');
  if (!baseUrl || !cookieSecret || cookieSecret.length < 32) {
    return null;
  }
  return { baseUrl, cookieSecret };
}

export function getUploadthingToken(): string | null {
  return readNonEmpty('UPLOADTHING_TOKEN');
}

export function getCronSecret(): string | null {
  const secret = readNonEmpty('CRON_SECRET');
  if (!secret || secret.length < 16) return null;
  return secret;
}

/**
 * Runtime-safe per-file upload limit for server-encrypted uploads.
 * Vercel Serverless Functions enforce a 4.5 MB request payload limit, so on Vercel
 * the safe default is 4 MB unless explicitly configured otherwise. On standalone Node
 * deployments, defaults up to 25 MB (bounded strictly to [1 MB, 25 MB]).
 */
export function getMaxCloudUploadBytes(): number {
  const raw = readNonEmpty('CLOUD_MAX_UPLOAD_BYTES');
  const isVercel = Boolean(process.env.VERCEL);
  const defaultMax = isVercel ? 4 * 1024 * 1024 : 25 * 1024 * 1024;
  if (!raw) return defaultMax;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1024 * 1024) return defaultMax;
  return Math.min(parsed, 25 * 1024 * 1024);
}

/**
 * Optional application-level per-user storage quota in bytes.
 * Returns null when unconfigured so the UI never invents fake free quotas.
 */
export function getConfiguredUserStorageQuotaBytes(): number | null {
  const raw = readNonEmpty('CLOUD_USER_STORAGE_QUOTA_BYTES');
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1024 * 1024) return null;
  return parsed;
}

export function getCloudServiceStatus(): CloudServiceStatus {
  const missingEnvVars: string[] = [];

  const database = Boolean(getDatabaseUrl());
  if (!database) missingEnvVars.push('DATABASE_URL');

  const authBase = Boolean(readNonEmpty('NEON_AUTH_BASE_URL'));
  const authSecretRaw = readNonEmpty('NEON_AUTH_COOKIE_SECRET');
  const authSecretValid = Boolean(authSecretRaw && authSecretRaw.length >= 32);
  if (!authBase) missingEnvVars.push('NEON_AUTH_BASE_URL');
  if (!authSecretValid) missingEnvVars.push('NEON_AUTH_COOKIE_SECRET');
  const auth = authBase && authSecretValid;

  const storage = Boolean(getUploadthingToken());
  if (!storage) missingEnvVars.push('UPLOADTHING_TOKEN');

  const encryption = isServerAssetEncryptionConfigured();
  if (!encryption) missingEnvVars.push('ASSET_ENCRYPTION_KEY');

  const cron = Boolean(getCronSecret());

  const allReady = database && auth && storage && encryption;
  return {
    database,
    auth,
    storage,
    encryption,
    cron,
    allReady,
    allConfigured: allReady,
    missingEnvVars,
    missingVariables: missingEnvVars,
    maxUploadBytes: getMaxCloudUploadBytes(),
    configuredQuotaBytes: getConfiguredUserStorageQuotaBytes(),
  };
}

export function getAppBaseOrigin(req?: Request): string {
  const configured = readNonEmpty('NEXT_PUBLIC_SITE_URL');
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  if (req) {
    try {
      const url = new URL(req.url);
      return url.origin;
    } catch {
      // fall through
    }
  }
  return 'https://zunifyimage.zunify.site';
}
