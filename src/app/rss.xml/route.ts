import { NextResponse } from 'next/server';
import { buildAbsoluteUrl } from '@/lib/seo';
import { localePath } from '@/lib/i18n/types';
import { TOOL_REGISTRY } from '@/lib/tools/registry';
import { GUIDES } from '@/lib/guides/content';

export const dynamic = 'force-dynamic';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET() {
  const origin = buildAbsoluteUrl('/').replace(/\/+$/, '');
  const nowUtc = new Date().toUTCString();
  const items: string[] = [];

  for (const guide of GUIDES) {
    const dt = new Date(guide.updatedAt);
    const pubDate = Number.isNaN(dt.getTime()) ? nowUtc : dt.toUTCString();
    for (const loc of ['en', 'es'] as const) {
      const link = buildAbsoluteUrl(localePath(loc, `/guides/${guide.slug}`));
      const title = guide.title[loc] || guide.title.en;
      const desc = guide.summary[loc] || guide.summary.en;
      items.push(
        `  <item>
    <title>${escapeXml(title)}</title>
    <link>${escapeXml(link)}</link>
    <guid isPermaLink="true">${escapeXml(link)}</guid>
    <pubDate>${pubDate}</pubDate>
    <category>Guide (${loc.toUpperCase()})</category>
    <description>${escapeXml(desc)}</description>
  </item>`
      );
    }
  }

  for (const tool of TOOL_REGISTRY.filter((t) => t.indexable).slice(0, 30)) {
    const link = buildAbsoluteUrl(localePath('en', `/tools/${tool.slug}`));
    items.push(
      `  <item>
    <title>${escapeXml(tool.name.en)} — ZunifyImage</title>
    <link>${escapeXml(link)}</link>
    <guid isPermaLink="true">${escapeXml(link)}</guid>
    <pubDate>${nowUtc}</pubDate>
    <category>Image Tool</category>
    <description>${escapeXml(tool.description.en)}</description>
  </item>`
    );
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>ZunifyImage — Free Online Image Tools &amp; Guides</title>
  <link>${escapeXml(origin)}</link>
  <description>Fast browser-based image converters, resizers, compressors, and guides in English &amp; Spanish.</description>
  <language>en-us</language>
  <atom:link href="${escapeXml(origin)}/rss.xml" rel="self" type="application/rss+xml" />
  <lastBuildDate>${nowUtc}</lastBuildDate>
${items.join('\n')}
</channel>
</rss>
`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300, s-maxage=1800, stale-while-revalidate=86400',
    },
  });
}
