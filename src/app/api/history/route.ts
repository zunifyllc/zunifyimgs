import { NextRequest } from 'next/server';
import { and, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { toolHistory } from '@/db/schema';
import { privateJson, requireAuthenticatedDb } from '@/lib/cloud/http';
import { RATE_LIMIT_POLICIES } from '@/lib/cloud/rateLimit';
import { toolSlugSchema } from '@/lib/cloud/validation';

export const dynamic = 'force-dynamic';

/**
 * Privacy contract: Tool history accepts ONLY the canonical `toolSlug` from the 58-tool registry.
 * Filenames, image bytes, EXIF metadata, or user document contents are NEVER accepted or stored.
 */
const recordHistoryBodySchema = z
  .object({
    toolSlug: toolSlugSchema,
  })
  .strict();

export async function GET(req: NextRequest) {
  const guard = await requireAuthenticatedDb(req);
  if (!guard.ok) return guard.response;

  const { user, db } = guard;
  try {
    const rows = await db
      .select({
        id: toolHistory.id,
        toolSlug: toolHistory.toolSlug,
        usageCount: toolHistory.usageCount,
        lastUsedAt: toolHistory.lastUsedAt,
      })
      .from(toolHistory)
      .where(eq(toolHistory.ownerId, user.id))
      .orderBy(desc(toolHistory.lastUsedAt))
      .limit(50);

    return privateJson({
      history: rows.map((row) => ({
        id: row.id,
        toolSlug: row.toolSlug,
        usageCount: row.usageCount,
        lastUsedAt: row.lastUsedAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error('[api/history] GET error:', err instanceof Error ? err.message : 'unknown');
    return privateJson(
      { code: 'HISTORY_UNAVAILABLE', error: 'Tool history is temporarily unavailable.' },
      503
    );
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireAuthenticatedDb(req, {
    checkOrigin: true,
    rateLimit: RATE_LIMIT_POLICIES.historyWrite,
  });
  if (!guard.ok) return guard.response;

  const { user, db } = guard;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return privateJson({ code: 'INVALID_JSON', error: 'Invalid JSON request body.' }, 400);
  }

  const parsed = recordHistoryBodySchema.safeParse(body);
  if (!parsed.success) {
    return privateJson(
      { code: 'VALIDATION_ERROR', error: 'Only a valid toolSlug is accepted for tool history.' },
      400
    );
  }

  const now = new Date();
  try {
    const [row] = await db
      .insert(toolHistory)
      .values({
        ownerId: user.id,
        toolSlug: parsed.data.toolSlug,
        usageCount: 1,
        lastUsedAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [toolHistory.ownerId, toolHistory.toolSlug],
        set: {
          usageCount: sql`${toolHistory.usageCount} + 1`,
          lastUsedAt: now,
          updatedAt: now,
        },
      })
      .returning();

    return privateJson(
      {
        entry: {
          id: row.id,
          toolSlug: row.toolSlug,
          usageCount: row.usageCount,
          lastUsedAt: row.lastUsedAt.toISOString(),
        },
      },
      201
    );
  } catch (err) {
    console.error('[api/history] POST error:', err instanceof Error ? err.message : 'unknown');
    return privateJson(
      { code: 'HISTORY_SAVE_FAILED', error: 'Could not update tool history.' },
      500
    );
  }
}

export async function DELETE(req: NextRequest) {
  const guard = await requireAuthenticatedDb(req, {
    checkOrigin: true,
    rateLimit: RATE_LIMIT_POLICIES.historyWrite,
  });
  if (!guard.ok) return guard.response;

  const { user, db } = guard;
  const slugParam = req.nextUrl.searchParams.get('toolSlug');

  try {
    if (slugParam) {
      const parsed = toolSlugSchema.safeParse(slugParam);
      if (!parsed.success) {
        return privateJson({ code: 'VALIDATION_ERROR', error: 'Invalid toolSlug.' }, 400);
      }
      await db
        .delete(toolHistory)
        .where(and(eq(toolHistory.ownerId, user.id), eq(toolHistory.toolSlug, parsed.data)));
      return privateJson({ cleared: true, toolSlug: parsed.data });
    }

    await db.delete(toolHistory).where(eq(toolHistory.ownerId, user.id));
    return privateJson({ cleared: true });
  } catch (err) {
    console.error('[api/history] DELETE error:', err instanceof Error ? err.message : 'unknown');
    return privateJson(
      { code: 'HISTORY_CLEAR_FAILED', error: 'Could not clear tool history.' },
      500
    );
  }
}
