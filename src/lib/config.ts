import { z } from 'zod';
import {
  ADSTERRA_BANNER_UNITS,
  ADSTERRA_NATIVE_UNIT,
  ADSTERRA_STANDALONE_UNITS,
  type AdDisplayFormatKey,
} from './ads/units';

export type AdFormatKey = AdDisplayFormatKey;

export interface AdUnitSpec {
  format: AdFormatKey;
  width: number;
  height: number;
  unitId: string | null;
  src: string | null;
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
    units: Record<AdFormatKey, AdUnitSpec>;
    standaloneEnabled: boolean;
    standaloneUnitsCount: number;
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

  // Single master switch governs all 9 supplied Adsterra publisher units.
  const enabled = parseStrictBoolean(env.NEXT_PUBLIC_ADSTERRA_ENABLED);

  const units: Record<AdFormatKey, AdUnitSpec> = {
    '728x90': {
      format: '728x90',
      width: ADSTERRA_BANNER_UNITS['728x90'].width,
      height: ADSTERRA_BANNER_UNITS['728x90'].height,
      unitId: enabled ? ADSTERRA_BANNER_UNITS['728x90'].key : null,
      src: enabled ? ADSTERRA_BANNER_UNITS['728x90'].src : null,
      configured: enabled,
    },
    '468x60': {
      format: '468x60',
      width: ADSTERRA_BANNER_UNITS['468x60'].width,
      height: ADSTERRA_BANNER_UNITS['468x60'].height,
      unitId: enabled ? ADSTERRA_BANNER_UNITS['468x60'].key : null,
      src: enabled ? ADSTERRA_BANNER_UNITS['468x60'].src : null,
      configured: enabled,
    },
    '320x50': {
      format: '320x50',
      width: ADSTERRA_BANNER_UNITS['320x50'].width,
      height: ADSTERRA_BANNER_UNITS['320x50'].height,
      unitId: enabled ? ADSTERRA_BANNER_UNITS['320x50'].key : null,
      src: enabled ? ADSTERRA_BANNER_UNITS['320x50'].src : null,
      configured: enabled,
    },
    '300x250': {
      format: '300x250',
      width: ADSTERRA_BANNER_UNITS['300x250'].width,
      height: ADSTERRA_BANNER_UNITS['300x250'].height,
      unitId: enabled ? ADSTERRA_BANNER_UNITS['300x250'].key : null,
      src: enabled ? ADSTERRA_BANNER_UNITS['300x250'].src : null,
      configured: enabled,
    },
    '160x300': {
      format: '160x300',
      width: ADSTERRA_BANNER_UNITS['160x300'].width,
      height: ADSTERRA_BANNER_UNITS['160x300'].height,
      unitId: enabled ? ADSTERRA_BANNER_UNITS['160x300'].key : null,
      src: enabled ? ADSTERRA_BANNER_UNITS['160x300'].src : null,
      configured: enabled,
    },
    '160x600': {
      format: '160x600',
      width: ADSTERRA_BANNER_UNITS['160x600'].width,
      height: ADSTERRA_BANNER_UNITS['160x600'].height,
      unitId: enabled ? ADSTERRA_BANNER_UNITS['160x600'].key : null,
      src: enabled ? ADSTERRA_BANNER_UNITS['160x600'].src : null,
      configured: enabled,
    },
    native: {
      format: 'native',
      width: 0,
      height: 0,
      unitId: enabled ? ADSTERRA_NATIVE_UNIT.key : null,
      src: enabled ? ADSTERRA_NATIVE_UNIT.src : null,
      configured: enabled,
    },
  };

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
      units,
      standaloneEnabled: enabled,
      standaloneUnitsCount: enabled ? ADSTERRA_STANDALONE_UNITS.length : 0,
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
});
