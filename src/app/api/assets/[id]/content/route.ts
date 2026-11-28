import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { mediaAssets } from '@/db/schema';
import { PRIVATE_NO_STORE_HEADERS, privateJson, requireAuthenticatedDb } from '@/lib/cloud/http';
import { uuidSchema } from '@/lib/cloud/validation';
import { createPrivateSignedUrl } from '@/lib/storage/uploadthing';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  const guard = await requireAuthenticatedDb(req, { requireStorage: true });
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return privateJson({ code: 'INVALID_ID', error: 'Invalid asset ID.' }, 400);
  }

  const { user, db } = guard;
  const [asset] = await db
    .select()
    .from(mediaAssets)
    .where(and(eq(mediaAssets.id, id), eq(mediaAssets.ownerId, user.id), eq(mediaAssets.status, 'ready')))
    .limit(1);

  if (!asset) {
    return privateJson({ code: 'ASSET_NOT_FOUND', error: 'Image asset not found.' }, 404);
  }

  const variant = req.nextUrl.searchParams.get('variant');
  const usePreview = variant === 'preview' && Boolean(asset.previewFileKey);
  const fileKey = usePreview && asset.previewFileKey ? asset.previewFileKey : asset.providerFileKey;

  try {
    const signedUrl = await createPrivateSignedUrl(fileKey, 120);
    const upstream = await fetch(signedUrl, { cache: 'no-store' });
    if (!upstream.ok || !upstream.body) {
      return privateJson(
        { code: 'STORAGE_FETCH_FAILED', error: 'Could not retrieve private image from storage.' },
        502
      );
    }

    const contentType = usePreview
      ? upstream.headers.get('content-type') || 'image/jpeg'
      : asset.detectedMime || upstream.headers.get('content-type') || 'application/octet-stream';

    const safeName = asset.originalFilename.replace(/["\\\r\n]+/g, '_');

    return new NextResponse(upstream.body, {
      status: 200,
      headers: {
        ...PRIVATE_NO_STORE_HEADERS,
        'Content-Type': contentType,
        'Content-Disposition': `inline; filename="${safeName}"`,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return privateJson(
      { code: 'STORAGE_FETCH_FAILED', error: 'Could not stream private image from storage.' },
      502
    );
  }
}
