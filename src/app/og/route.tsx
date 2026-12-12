import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';

export const runtime = 'edge';

export function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const rawTitle = (searchParams.get('title') || 'ZunifyImage — All-in-One Image Tools').trim();
  const title = rawTitle.slice(0, 88);
  const locale = searchParams.get('locale') === 'es' ? 'es' : 'en';
  const badge = (
    searchParams.get('badge') ||
    (locale === 'es' ? 'Herramientas Gratis · 100% Privado' : 'Free Online Tool · 100% Private')
  ).slice(0, 44);

  const subtitle =
    locale === 'es'
      ? 'Convierte, comprime, recorta y edita JPEG, PNG, WebP, AVIF y HEIC directo en tu navegador.'
      : 'Convert, compress, resize, crop, and edit JPEG, PNG, WebP, AVIF & HEIC directly in your browser.';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '56px 64px',
          background: 'linear-gradient(135deg, #0f172a 0%, #0c4a6e 55%, #0284c7 100%)',
          color: '#f8fafc',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div
              style={{
                width: '54px',
                height: '54px',
                borderRadius: '14px',
                background: '#38bdf8',
                color: '#0f172a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '32px',
                fontWeight: 900,
              }}
            >
              Z
            </div>
            <div style={{ fontSize: '30px', fontWeight: 800, letterSpacing: '-0.02em' }}>
              ZunifyImage
            </div>
          </div>
          <div
            style={{
              padding: '10px 22px',
              borderRadius: '999px',
              background: 'rgba(15, 23, 42, 0.55)',
              border: '1px solid rgba(125, 211, 252, 0.45)',
              color: '#bae6fd',
              fontSize: '20px',
              fontWeight: 600,
            }}
          >
            {badge}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '1020px' }}>
          <div
            style={{
              fontSize: title.length > 42 ? '52px' : '64px',
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: '-0.03em',
              color: '#ffffff',
            }}
          >
            {title}
          </div>
          <div style={{ fontSize: '26px', lineHeight: 1.4, color: '#cbd5e1' }}>{subtitle}</div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(255, 255, 255, 0.16)',
            paddingTop: '24px',
            fontSize: '21px',
            color: '#e0f2fe',
          }}
        >
          <div style={{ display: 'flex', gap: '24px' }}>
            <span>No Upload Needed</span>
            <span>•</span>
            <span>No Watermarks</span>
            <span>•</span>
            <span>58+ Tools</span>
          </div>
          <div style={{ fontWeight: 700, color: '#38bdf8' }}>zunifyimage.zunify.site</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        'Cache-Control': 'public, max-age=86400, s-maxage=31536000, stale-while-revalidate=86400',
      },
    }
  );
}
