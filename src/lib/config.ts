import { z } from 'zod';
import {
  ADSTERRA_BANNER_UNITS,
  ADSTERRA_GLOBAL_SCRIPTS,
  ADSTERRA_NATIVE_BANNER,
  ONCLICKA_PUBLISHER,
  type AdDisplayFormatKey,
} from './ads/units';

export type AdFormatKey = AdDisplayFormatKey;

export interface AdUnitSpec {
  format: AdFormatKey;
  width: number;
  height: number;
  bannerId: string | null;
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
  ads: {
    provider: 'Onclicka + Adsterra';
    enabled: boolean;
    testMode: boolean;
    publisherId: string;
    scriptUrl: string;
    sliderSpotId: string;
    sliderVastUrl: string;
    popunderUrl: string;
    socialBarUrl: string;
    nativeBannerScriptUrl: string;
    nativeBannerContainerId: string;
    adFrameOrigin: string | null;
    units: Record<AdFormatKey, AdUnitSpec>;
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
  const proposedOrigin = 'https://images.zunify.site';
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

  const testMode = parseStrictBoolean(env.NEXT_PUBLIC_AD_TEST_MODE);
  const enabled = true;

  const rawAdFrameOrigin = parseOptionalString(env.NEXT_PUBLIC_AD_FRAME_ORIGIN);
  let adFrameOrigin: string | null = null;
  if (rawAdFrameOrigin) {
    const parsedAdOrigin = optionalUrlSchema.safeParse(rawAdFrameOrigin);
    if (parsedAdOrigin.success && parsedAdOrigin.data.startsWith('https://')) {
      try {
        adFrameOrigin = new URL(parsedAdOrigin.data).origin;
      } catch {
        adFrameOrigin = null;
      }
    }
  }

  const buildUnitSpec = (format: AdFormatKey): AdUnitSpec => ({
    format,
    width: ADSTERRA_BANNER_UNITS[format].width,
    height: ADSTERRA_BANNER_UNITS[format].height,
    bannerId: enabled ? ADSTERRA_BANNER_UNITS[format].key : null,
    configured: enabled,
  });

  const units: Record<AdFormatKey, AdUnitSpec> = {
    '728x90': buildUnitSpec('728x90'),
    '468x60': buildUnitSpec('468x60'),
    '320x50': buildUnitSpec('320x50'),
    '300x250': buildUnitSpec('300x250'),
    '160x600': buildUnitSpec('160x600'),
    '160x300': buildUnitSpec('160x300'),
  };

  return {
    brandName: 'ZunifyImage',
    descriptor: 'All-in-One Image Tools',
    publisher: 'Zunify LLC',
    supportEmail: 'zunifytechllc@gmail.com',
    proposedHostname: 'images.zunify.site',
    canonicalOrigin,
    deploymentEnv,
    isPreviewDeployment,
    allowIndexing,
    googleSiteVerification,
    analyticsId,
    ads: {
      provider: ONCLICKA_PUBLISHER.providerName,
      enabled,
      testMode,
      publisherId: ONCLICKA_PUBLISHER.publisherId,
      scriptUrl: ONCLICKA_PUBLISHER.adManagerScriptUrl,
      sliderSpotId: ONCLICKA_PUBLISHER.sliderSpotId,
      sliderVastUrl: ONCLICKA_PUBLISHER.sliderVastUrl,
      popunderUrl: ADSTERRA_GLOBAL_SCRIPTS.popunderUrl,
      socialBarUrl: ADSTERRA_GLOBAL_SCRIPTS.socialBarUrl,
      nativeBannerScriptUrl: ADSTERRA_NATIVE_BANNER.scriptUrl,
      nativeBannerContainerId: ADSTERRA_NATIVE_BANNER.containerId,
      adFrameOrigin,
      units,
    },
    footerCredit:
      '© 2026 ZunifyImage. | Develop By Naira Umar Chaudhary & Muhammad Umar Chaudhary | Powered By Zunify LLC',
  };
}

export const siteConfig: SiteConfig = buildSiteConfig({
  VERCEL_ENV: process.env.VERCEL_ENV,
  NEXT_PUBLIC_VERCEL_ENV: process.env.NEXT_PUBLIC_VERCEL_ENV,
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_ALLOW_INDEXING: process.env.NEXT_PUBLIC_ALLOW_INDEXING,
  NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
  NEXT_PUBLIC_ANALYTICS_ID: process.env.NEXT_PUBLIC_ANALYTICS_ID,
  NEXT_PUBLIC_AD_TEST_MODE: process.env.NEXT_PUBLIC_AD_TEST_MODE,
  NEXT_PUBLIC_AD_FRAME_ORIGIN: process.env.NEXT_PUBLIC_AD_FRAME_ORIGIN,
});
