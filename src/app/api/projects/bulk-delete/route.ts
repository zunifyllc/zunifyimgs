import { NextRequest } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import { projects } from '@/db/schema';
import { privateJson, requireAuthenticatedDb } from '@/lib/cloud/http';
import { RATE_LIMIT_POLICIES } from '@/lib/cloud/rateLimit';
import { bulkDeleteIdsSchema } from '@/lib/cloud/validation';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const guard = await requireAuthenticatedDb(req, {
    checkOrigin: true,
    rateLimit: RATE_LIMIT_POLICIES.projectWrite,
  });
  if (!guard.ok) return guard.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return privateJson({ code: 'INVALID_JSON', error: 'Invalid JSON request body.' }, 400);
  }

  const parsed = bulkDeleteIdsSchema.safeParse(body);
  if (!parsed.success) {
    return privateJson(
      { code: 'VALIDATION_ERROR', error: parsed.error.issues[0]?.message || 'Invalid project IDs.' },
      400
    );
  }

  const { user, db } = guard;
  const uniqueIds = Array.from(new Set(parsed.data.ids));

  const deleted = await db
    .delete(projects)
    .where(and(eq(projects.ownerId, user.id), inArray(projects.id, uniqueIds)))
    .returning({ id: projects.id });

  return privateJson({
    deletedCount: deleted.length,
    deletedIds: deleted.map((row) => row.id),
  });
}
