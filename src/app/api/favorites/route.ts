import { NextRequest } from 'next/server';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { favoriteTools } from '@/db/schema';
import { privateJson, requireAuthenticatedDb } from '@/lib/cloud/http';
import { RATE_LIMIT_POLICIES } from '@/lib/cloud/rateLimit';
import { toolSlugSchema } from '@/lib/cloud/validation';

export const dynamic = 'force-dynamic';

const favoriteBodySchema = z.object({
  toolSlug: toolSlugSchema,
});

export async function GET(req: NextRequest) {
  const guard = await requireAuthenticatedDb(req);
  if (!guard.ok) return guard.response;

  const { user, db } = guard;
  try {
    const rows = await db
      .select({
        id: favoriteTools.id,
        toolSlug: favoriteTools.toolSlug,
        createdAt: favoriteTools.createdAt,
      })
      .from(favoriteTools)
      .where(eq(favoriteTools.ownerId, user.id))
      .orderBy(desc(favoriteTools.createdAt));

    return privateJson({
      favorites: rows.map((row) => ({
        id: row.id,
        toolSlug: row.toolSlug,
        createdAt: row.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error('[api/favorites] GET error:', err instanceof Error ? err.message : 'unknown');
    return privateJson(
      { code: 'FAVORITES_UNAVAILABLE', error: 'Favorites storage is temporarily unavailable.' },
      503
    );
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireAuthenticatedDb(req, {
    checkOrigin: true,
    rateLimit: RATE_LIMIT_POLICIES.favoritesWrite,
  });
  if (!guard.ok) return guard.response;

  const { user, db } = guard;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return privateJson({ code: 'INVALID_JSON', error: 'Invalid JSON request body.' }, 400);
  }

  const parsed = favoriteBodySchema.safeParse(body);
  if (!parsed.success) {
    return privateJson(
      { code: 'VALIDATION_ERROR', error: parsed.error.issues[0]?.message || 'Invalid tool.' },
      400
    );
  }

  try {
    await db
      .insert(favoriteTools)
      .values({
        ownerId: user.id,
        toolSlug: parsed.data.toolSlug,
      })
      .onConflictDoNothing({
        target: [favoriteTools.ownerId, favoriteTools.toolSlug],
      });

    return privateJson({ saved: true, toolSlug: parsed.data.toolSlug }, 201);
  } catch (err) {
    console.error('[api/favorites] POST error:', err instanceof Error ? err.message : 'unknown');
    return privateJson(
      { code: 'FAVORITES_SAVE_FAILED', error: 'Could not save favorite tool.' },
      500
    );
  }
}

export async function DELETE(req: NextRequest) {
  const guard = await requireAuthenticatedDb(req, {
    checkOrigin: true,
    rateLimit: RATE_LIMIT_POLICIES.favoritesWrite,
  });
  if (!guard.ok) return guard.response;

  const { user, db } = guard;
  const slugParam = req.nextUrl.searchParams.get('toolSlug');
  const parsed = toolSlugSchema.safeParse(slugParam);
  if (!parsed.success) {
    return privateJson({ code: 'VALIDATION_ERROR', error: 'Valid toolSlug query parameter is required.' }, 400);
  }

  try {
    await db
      .delete(favoriteTools)
      .where(and(eq(favoriteTools.ownerId, user.id), eq(favoriteTools.toolSlug, parsed.data)));

    return privateJson({ removed: true, toolSlug: parsed.data });
  } catch (err) {
    console.error('[api/favorites] DELETE error:', err instanceof Error ? err.message : 'unknown');
    return privateJson(
      { code: 'FAVORITES_DELETE_FAILED', error: 'Could not remove favorite tool.' },
      500
    );
  }
}
