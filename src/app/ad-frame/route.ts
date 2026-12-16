import { NextRequest, NextResponse } from 'next/server';
import { siteConfig } from '@/lib/config';
import { buildIsolatedAdFrameHtml, isAllowedDisplayFormat } from '@/lib/ads/units';

export const dynamic = 'force-dynamic';

export function GET(req: NextRequest) {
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

  return new NextResponse(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Robots-Tag': 'noindex, nofollow',
      'Referrer-Policy': 'origin',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'SAMEORIGIN',
      'Cache-Control': 'public, max-age=300, must-revalidate',
    },
  });
}
