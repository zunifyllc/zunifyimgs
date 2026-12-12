import { NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import { userProfiles } from '@/db/schema';
import { privateJson, requireAuthenticatedDb } from '@/lib/cloud/http';
import { RATE_LIMIT_POLICIES } from '@/lib/cloud/rateLimit';
import { updateProfileBodySchema } from '@/lib/cloud/validation';

export const dynamic = 'force-dynamic';

function serializeProfile(
  user: {
    id: string;
    email: string;
    name: string | null;
    emailVerified: boolean;
    createdAt: string | null;
  },
  row: typeof userProfiles.$inferSelect | null
) {
  return {
    userId: user.id,
    email: user.email,
    emailVerified: user.emailVerified,
    accountCreatedAt: user.createdAt,
    fullName: row?.fullName || user.name || '',
    displayName: row?.displayName || row?.fullName || user.name || '',
    bio: row?.bio ?? '',
    country: row?.country ?? '',
    avatarAssetId: row?.avatarAssetId ?? null,
    avatarUrl: row?.avatarAssetId
      ? `/api/assets/${row.avatarAssetId}/content?variant=original`
      : null,
    preferredLanguage: (row?.preferredLanguage === 'es' ? 'es' : 'en') as 'en' | 'es',
    preferredTheme: (
      row?.preferredTheme === 'light' || row?.preferredTheme === 'dark'
        ? row.preferredTheme
        : 'system'
    ) as 'system' | 'light' | 'dark',
    updatedAt: row?.updatedAt ? row.updatedAt.toISOString() : null,
  };
}

export async function GET(req: NextRequest) {
  const guard = await requireAuthenticatedDb(req);
  if (!guard.ok) return guard.response;

  const { user, db } = guard;

  try {
    const [row] = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, user.id))
      .limit(1);

    return privateJson({ profile: serializeProfile(user, row ?? null) });
  } catch (err) {
    console.error('[api/account/profile] GET error:', err instanceof Error ? err.message : 'unknown');
    return privateJson(
      {
        code: 'PROFILE_UNAVAILABLE',
        error: 'Profile storage is temporarily unavailable. Ensure database migrations have been applied.',
      },
      503
    );
  }
}

export async function PATCH(req: NextRequest) {
  const guard = await requireAuthenticatedDb(req, {
    checkOrigin: true,
    rateLimit: RATE_LIMIT_POLICIES.profileWrite,
  });
  if (!guard.ok) return guard.response;

  const { user, db } = guard;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return privateJson({ code: 'INVALID_JSON', error: 'Invalid JSON request body.' }, 400);
  }

  const parsed = updateProfileBodySchema.safeParse(body);
  if (!parsed.success) {
    return privateJson(
      {
        code: 'VALIDATION_ERROR',
        error: parsed.error.issues[0]?.message || 'Invalid profile fields.',
      },
      400
    );
  }

  const data = parsed.data;
  const now = new Date();

  try {
    const [existing] = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, user.id))
      .limit(1);

    const nextValues = {
      fullName: data.fullName ?? existing?.fullName ?? user.name ?? '',
      displayName: data.displayName ?? existing?.displayName ?? user.name ?? '',
      bio: data.bio ?? existing?.bio ?? '',
      country: data.country ?? existing?.country ?? '',
      preferredLanguage: data.preferredLanguage ?? existing?.preferredLanguage ?? 'en',
      preferredTheme: data.preferredTheme ?? existing?.preferredTheme ?? 'system',
      updatedAt: now,
    };

    const [saved] = await db
      .insert(userProfiles)
      .values({
        userId: user.id,
        ...nextValues,
        createdAt: now,
      })
      .onConflictDoUpdate({
        target: userProfiles.userId,
        set: nextValues,
      })
      .returning();

    return privateJson({ profile: serializeProfile(user, saved) });
  } catch (err) {
    console.error('[api/account/profile] PATCH error:', err instanceof Error ? err.message : 'unknown');
    return privateJson(
      { code: 'PROFILE_SAVE_FAILED', error: 'Could not save profile changes. Please try again.' },
      500
    );
  }
}
