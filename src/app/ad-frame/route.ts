import { NextRequest, NextResponse } from 'next/server';
import { siteConfig } from '@/lib/config';
import { buildIsolatedAdFrameHtml, isAllowedDisplayFormat } from '@/lib/ads/units';

export const dynamic = 'force-dynamic';

/**
 * Isolated HTML frame wrapper for Onclicka display units on private/workspace pages.
 *
 * Security & attribution model:
 * - Mounted ONLY inside `OnclickaSlot` when `isolated={true}` (tools, Photo Editor,
 *   sign-in/sign-up, dashboard, profile, settings, projects, favorites, history, library).
 * - Embedded either via an owner-controlled distinct `NEXT_PUBLIC_AD_FRAME_ORIGIN`
 *   (cross-origin Same-Origin Policy isolation + valid Referer) or via strict opaque
 *   sandbox (`allow-scripts allow-popups allow-popups-to-escape-sandbox`, no
 *   `allow-same-origin` or `allow-top-navigation`) so publisher scripts can NEVER read
 *   parent DOM, passwords, cookies, localStorage, filenames, image bytes, private URLs,
 *   or editor state.
 * - Reads no cookies, auth state, or user data.
 * - Strict allowlist lookup on ?unit= (zero user input reflected into HTML).
 */
export function GET(req: NextRequest) {
  if (!siteConfig.ads.enabled) {
    return new NextResponse(null, {
      status: 204,
      headers: {
        'X-Robots-Tag': 'noindex, nofollow',
        'Referrer-Policy': 'origin',
        'Cache-Control': 'no-store',
      },
    });
  }

  const unitParam = req.nextUrl.searchParams.get('unit');
  if (!isAllowedDisplayFormat(unitParam)) {
    return new NextResponse('Invalid ad unit', {
      status: 400,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Robots-Tag': 'noindex, nofollow',
        'Referrer-Policy': 'origin',
        'Cache-Control': 'no-store',
      },
    });
  }

  const html = buildIsolatedAdFrameHtml(unitParam, {
    testMode: siteConfig.ads.testMode,
  });
  const hasDistinctAdOrigin =
    Boolean(siteConfig.ads.adFrameOrigin) &&
    siteConfig.ads.adFrameOrigin !== siteConfig.canonicalOrigin;
  const frameAncestors = hasDistinctAdOrigin
    ? `frame-ancestors 'self' ${siteConfig.canonicalOrigin}`
    : "frame-ancestors 'self'";

  const headers: Record<string, string> = {
    'Content-Type': 'text/html; charset=utf-8',
    'X-Robots-Tag': 'noindex, nofollow',
    'Referrer-Policy': 'origin',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'public, max-age=60, must-revalidate',
    'Content-Security-Policy': [
      "default-src https: data: blob: 'unsafe-inline' 'unsafe-eval'",
      "script-src https: 'unsafe-inline' 'unsafe-eval'",
      "img-src https: data: blob:",
      "style-src https: 'unsafe-inline'",
      "font-src https: data:",
      "media-src https: data: blob:",
      "frame-src https: data: blob:",
      "connect-src https:",
      frameAncestors,
      "base-uri 'none'",
      "object-src 'none'",
    ].join('; '),
  };

  if (!hasDistinctAdOrigin) {
    headers['X-Frame-Options'] = 'SAMEORIGIN';
  }

  return new NextResponse(html, {
    status: 200,
    headers,
  });
}
