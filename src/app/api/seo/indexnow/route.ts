import { NextRequest, NextResponse } from 'next/server';
import sitemap from '@/app/sitemap';
import { siteConfig } from '@/lib/config';

const INDEXNOW_KEY = 'zunifyimage2026indexnowkey9a4f8c2e';

export async function POST(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization');
  if (!cronSecret || auth !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const urls = sitemap().map((entry) => entry.url);
  const host = new URL(siteConfig.canonicalOrigin).host;
  const payload = {
    host,
    key: INDEXNOW_KEY,
    keyLocation: `${siteConfig.canonicalOrigin}/${INDEXNOW_KEY}.txt`,
    urlList: urls,
  };

  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
  });

  return NextResponse.json({
    submitted: urls.length,
    indexNowStatus: res.status,
    ok: res.ok,
  });
}
