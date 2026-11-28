import { NextRequest, NextResponse } from 'next/server';
import { siteConfig } from '@/lib/config';
import { buildIsolatedAdFrameHtml, isAllowedDisplayFormat } from '@/lib/ads/units';

export const dynamic = 'force-dynamic';

/**
 * Isolated HTML frame wrapper for Adsterra display units.
 *
 * Security boundary:
 * - Embedded via <iframe sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer">
 *   (STRICTLY without allow-same-origin) so scripts execute inside a unique opaque origin
 *   and cannot read parent DOM, cookies, localStorage, filenames, project titles, or sessions.
 * - Reads no cookies, auth state, or user data.
 * - Strict allowlist lookup on ?unit= (zero user input reflected into HTML).
 */
export function GET(req: NextRequest) {
  if (!siteConfig.adsterra.enabled) {
    return new NextResponse(null, {
      status: 204,
      headers: {
        'X-Robots-Tag': 'noindex, nofollow',
        'Referrer-Policy': 'no-referrer',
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
        'Referrer-Policy': 'no-referrer',
        'Cache-Control': 'no-store',
      },
    });
  }

  const html = buildIsolatedAdFrameHtml(unitParam);

  return new NextResponse(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Robots-Tag': 'noindex, nofollow',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'SAMEORIGIN',
      'Cache-Control': 'public, max-age=300',
      'Content-Security-Policy': [
        "default-src https: data: blob: 'unsafe-inline' 'unsafe-eval'",
        "script-src https: 'unsafe-inline' 'unsafe-eval'",
        "img-src https: data: blob:",
        "style-src https: 'unsafe-inline'",
        "frame-src https:",
        "connect-src https:",
        "frame-ancestors 'self'",
        "base-uri 'none'",
        "object-src 'none'",
      ].join('; '),
    },
  });
}
