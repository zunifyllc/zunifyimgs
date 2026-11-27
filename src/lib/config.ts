import { z } from 'zod';

export type AdFormatKey =
  | '728x90'
  | '468x60'
  | '320x50'
  | '300x250'
  | '160x600'
  | '160x300'
  | 'native';

export interface AdUnitSpec {
  format: AdFormatKey;
  width: number;
  height: number;
  unitId: string | null;
  configured: boolean;
}

export type DeploymentEnv = 'production' | 'preview' | 'development' | 'local';

export interface SiteConfig {
  brandName: string;
  descriptor: string;
  publisher: string;
  supportEmail: string;
  proposedHostname: string;
  canonicalOrigin: string;
  deploymentEnv: DeploymentEnv;
  isPreviewDeployment: boolean;
  allowIndexing: boolean;
  googleSiteVerification: string | null;
  analyticsId: string | null;
  adsterra: {
    enabled: boolean;
    scriptHost: string | null;
    units: Record<AdFormatKey, AdUnitSpec>;
    // Explicitly disabled invasive formats per policy
    popunderEnabled: false;
    socialBarEnabled: false;
    directLinksEnabled: false;
  };
  footerCredit: string;
}

const optionalUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((value) => value.startsWith('https://') || value.startsWith('http://'), {
    message: 'Site URL must use http or https protocol',
  });

const optionalHostSchema = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, 'Invalid hostname');

const optionalUnitKeySchema = z
  .string()
  .trim()
  .min(4)
  .max(128)
  .regex(/^[a-zA-Z0-9_:/.-]+$/, 'Invalid unit identifier');

const optionalVerificationSchema = z
  .string()
  .trim()
  .min(8)
  .max(256)
  .regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid verification token');

function parseOptionalString(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed.toLowerCase() === 'false' ||
    trimmed.toLowerCase() === 'off' ||
    trimmed === '0'
  ) {
    return null;
  }
  return trimmed;
}

function parseStrictBoolean(raw: string | undefined): boolean {
  if (!raw) return false;
  return raw.trim().toLowerCase() === 'true';
}

function validateOptionalUnit(raw: string | undefined): string | null {
  const value = parseOptionalString(raw);
  if (!value) return null;
  const parsed = optionalUnitKeySchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

function resolveDeploymentEnv(env: Record<string, string | undefined>): DeploymentEnv {
  const raw = (env.VERCEL_ENV ?? env.NEXT_PUBLIC_VERCEL_ENV ?? '').trim().toLowerCase();
  if (raw === 'production') return 'production';
  if (raw === 'preview') return 'preview';
  if (raw === 'development') return 'development';
  return 'local';
}

export function buildSiteConfig(env: Record<string, string | undefined>): SiteConfig {
  const proposedOrigin = 'https://zunifyimage.zunify.site';
  const rawSiteUrl = parseOptionalString(env.NEXT_PUBLIC_SITE_URL);
  let canonicalOrigin = proposedOrigin;
  if (rawSiteUrl) {
    const parsedUrl = optionalUrlSchema.safeParse(rawSiteUrl);
    if (parsedUrl.success) {
      canonicalOrigin = parsedUrl.data.replace(/\/+$/, '');
    }
  }

  const deploymentEnv = resolveDeploymentEnv(env);
  const isPreviewDeployment = deploymentEnv === 'preview' || deploymentEnv === 'development';

  // Indexing is permitted ONLY when explicitly set to "true" AND not running in a Vercel Preview/Dev deployment.
  const requestedIndexing = parseStrictBoolean(env.NEXT_PUBLIC_ALLOW_INDEXING);
  const allowIndexing = !isPreviewDeployment && requestedIndexing;

  const rawVerification = parseOptionalString(env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION);
  const parsedVerification = rawVerification
    ? optionalVerificationSchema.safeParse(rawVerification)
    : null;
  const googleSiteVerification =
    parsedVerification && parsedVerification.success ? parsedVerification.data : null;

  const rawAnalytics = parseOptionalString(env.NEXT_PUBLIC_ANALYTICS_ID);
  const analyticsId =
    rawAnalytics && /^[a-zA-Z0-9_-]{3,64}$/.test(rawAnalytics) ? rawAnalytics : null;

  const adMasterRequested = parseStrictBoolean(env.NEXT_PUBLIC_ADSTERRA_ENABLED);
  const adToggleOff = !adMasterRequested;

  const rawScriptHost = parseOptionalString(env.NEXT_PUBLIC_ADSTERRA_SCRIPT_HOST);
  let scriptHost: string | null = null;
  if (rawScriptHost) {
    const parsedHost = optionalHostSchema.safeParse(rawScriptHost);
    if (parsedHost.success) {
      scriptHost = parsedHost.data;
    }
  }

  const rawUnits: Record<AdFormatKey, { w: number; h: number; raw: string | undefined }> = {
    '728x90': { w: 728, h: 90, raw: env.NEXT_PUBLIC_ADSTERRA_UNIT_728X90 },
    '468x60': { w: 468, h: 60, raw: env.NEXT_PUBLIC_ADSTERRA_UNIT_468X60 },
    '320x50': { w: 320, h: 50, raw: env.NEXT_PUBLIC_ADSTERRA_UNIT_320X50 },
    '300x250': { w: 300, h: 250, raw: env.NEXT_PUBLIC_ADSTERRA_UNIT_300X250 },
    '160x600': { w: 160, h: 600, raw: env.NEXT_PUBLIC_ADSTERRA_UNIT_160X600 },
    '160x300': { w: 160, h: 300, raw: env.NEXT_PUBLIC_ADSTERRA_UNIT_160X300 },
    native: { w: 0, h: 0, raw: env.NEXT_PUBLIC_ADSTERRA_UNIT_NATIVE },
  };

  const units = {} as Record<AdFormatKey, AdUnitSpec>;
  let anyUnitConfigured = false;
  (Object.keys(rawUnits) as AdFormatKey[]).forEach((key) => {
    const unitId = adToggleOff ? null : validateOptionalUnit(rawUnits[key].raw);
    const configured = Boolean(!adToggleOff && scriptHost && unitId);
    if (configured) anyUnitConfigured = true;
    units[key] = {
      format: key,
      width: rawUnits[key].w,
      height: rawUnits[key].h,
      unitId,
      configured,
    };
  });

  const enabled = Boolean(adMasterRequested && scriptHost && anyUnitConfigured);

  return {
    brandName: 'ZunifyImage',
    descriptor: 'All-in-One Image Tools',
    publisher: 'Zunify LLC',
    supportEmail: 'zunifytechllc@gmail.com',
    proposedHostname: 'zunifyimage.zunify.site',
    canonicalOrigin,
    deploymentEnv,
    isPreviewDeployment,
    allowIndexing,
    googleSiteVerification,
    analyticsId,
    adsterra: {
      enabled,
      scriptHost,
      units,
      popunderEnabled: false,
      socialBarEnabled: false,
      directLinksEnabled: false,
    },
    footerCredit:
      '© 2026 ZunifyImage. | Develop By Naira Mustafa & M. Umar Efandi | Powered By Zunify LLC',
  };
}

export const siteConfig: SiteConfig = buildSiteConfig({
  VERCEL_ENV: process.env.VERCEL_ENV,
  NEXT_PUBLIC_VERCEL_ENV: process.env.NEXT_PUBLIC_VERCEL_ENV,
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_ALLOW_INDEXING: process.env.NEXT_PUBLIC_ALLOW_INDEXING,
  NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
  NEXT_PUBLIC_ANALYTICS_ID: process.env.NEXT_PUBLIC_ANALYTICS_ID,
  NEXT_PUBLIC_ADSTERRA_ENABLED: process.env.NEXT_PUBLIC_ADSTERRA_ENABLED,
  NEXT_PUBLIC_ADSTERRA_SCRIPT_HOST: process.env.NEXT_PUBLIC_ADSTERRA_SCRIPT_HOST,
  NEXT_PUBLIC_ADSTERRA_UNIT_728X90: process.env.NEXT_PUBLIC_ADSTERRA_UNIT_728X90,
  NEXT_PUBLIC_ADSTERRA_UNIT_468X60: process.env.NEXT_PUBLIC_ADSTERRA_UNIT_468X60,
  NEXT_PUBLIC_ADSTERRA_UNIT_320X50: process.env.NEXT_PUBLIC_ADSTERRA_UNIT_320X50,
  NEXT_PUBLIC_ADSTERRA_UNIT_300X250: process.env.NEXT_PUBLIC_ADSTERRA_UNIT_300X250,
  NEXT_PUBLIC_ADSTERRA_UNIT_160X600: process.env.NEXT_PUBLIC_ADSTERRA_UNIT_160X600,
  NEXT_PUBLIC_ADSTERRA_UNIT_160X300: process.env.NEXT_PUBLIC_ADSTERRA_UNIT_160X300,
  NEXT_PUBLIC_ADSTERRA_UNIT_NATIVE: process.env.NEXT_PUBLIC_ADSTERRA_UNIT_NATIVE,
});
