import { NextRequest } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { mediaAssets } from '@/db/schema';
import { privateJson, requireAuthenticatedDb } from '@/lib/cloud/http';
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
  const fileKey =
    variant === 'preview' && asset.previewFileKey ? asset.previewFileKey : asset.providerFileKey;

  try {
    const expiresInSeconds = 60;
    const signedUrl = await createPrivateSignedUrl(fileKey, expiresInSeconds);
    return privateJson({ signedUrl, expiresInSeconds });
  } catch {
    return privateJson(
      { code: 'SIGNED_URL_FAILED', error: 'Could not generate temporary download link.' },
      502
    );
  }
}
