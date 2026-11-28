import 'server-only';

export interface CloudServiceStatus {
  database: boolean;
  auth: boolean;
  storage: boolean;
  allReady: boolean;
  allConfigured: boolean;
  missingEnvVars: string[];
  missingVariables: string[];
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

  const allReady = database && auth && storage;
  return {
    database,
    auth,
    storage,
    allReady,
    allConfigured: allReady,
    missingEnvVars,
    missingVariables: missingEnvVars,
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
