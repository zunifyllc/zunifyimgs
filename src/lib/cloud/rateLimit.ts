import 'server-only';

import { createHash } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/db';
import { rateLimitBuckets } from '@/db/schema';
import { evaluateFixedWindowRateLimit, type RateLimitPolicy } from '@/lib/cloud/rateLimitLogic';

export { RATE_LIMIT_POLICIES, type RateLimitPolicy, type RateLimitDecision } from '@/lib/cloud/rateLimitLogic';

interface MemoryBucket {
  count: number;
  windowStartMs: number;
  expiresAtMs: number;
}

const memoryBuckets = new Map<string, MemoryBucket>();
const MAX_MEMORY_BUCKETS = 2000;

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first.slice(0, 80);
  }
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp.slice(0, 80);
  return 'unknown';
}

function hashIdentifier(raw: string): string {
  return createHash('sha256').update(raw).digest('hex').slice(0, 32);
}

function pruneMemoryBuckets(nowMs: number) {
  if (memoryBuckets.size < MAX_MEMORY_BUCKETS) return;
  for (const [k, v] of memoryBuckets.entries()) {
    if (v.expiresAtMs <= nowMs) {
      memoryBuckets.delete(k);
    }
  }
}

export interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number;
  limit: number;
  resetAtSeconds: number;
  retryAfterSeconds: number;
  source: 'database' | 'memory';
}

/**
 * Enforces a persistent fixed-window rate limit backed by PostgreSQL (`rate_limit_buckets`),
 * with a bounded in-memory fallback if the database is unavailable or migration is pending.
 */
export async function consumeRateLimit(params: {
  policy: RateLimitPolicy;
  subjectKey: string;
}): Promise<RateLimitCheckResult> {
  const nowMs = Date.now();
  const windowMs = params.policy.windowSeconds * 1000;
  const windowStartMs = Math.floor(nowMs / windowMs) * windowMs;
  const expiresAtMs = windowStartMs + windowMs;
  const bucketKey = `${params.policy.scope}:${hashIdentifier(params.subjectKey)}:${Math.floor(windowStartMs / windowMs)}`;

  const db = getDb();
  if (db) {
    try {
      const windowStartDate = new Date(windowStartMs);
      const expiresAtDate = new Date(expiresAtMs);
      const nowDate = new Date(nowMs);

      const rows = await db
        .insert(rateLimitBuckets)
        .values({
          bucketKey,
          count: 1,
          windowStart: windowStartDate,
          expiresAt: expiresAtDate,
          updatedAt: nowDate,
        })
        .onConflictDoUpdate({
          target: rateLimitBuckets.bucketKey,
          set: {
            count: sql`${rateLimitBuckets.count} + 1`,
            updatedAt: nowDate,
          },
        })
        .returning({ count: rateLimitBuckets.count });

      const count = rows[0]?.count ?? 1;
      const decision = evaluateFixedWindowRateLimit({
        currentCount: count - 1,
        limit: params.policy.limit,
        windowStartMs,
        windowSeconds: params.policy.windowSeconds,
        nowMs,
      });

      // Probabilistic opportunistic cleanup of expired buckets (~2% of writes)
      if (Math.random() < 0.02) {
        db.delete(rateLimitBuckets)
          .where(sql`${rateLimitBuckets.expiresAt} < ${nowDate}`)
          .catch(() => {});
      }

      return {
        ...decision,
        source: 'database',
      };
    } catch {
      // Fall back to in-memory limiter if DB table is not yet migrated or transiently unreachable
    }
  }

  pruneMemoryBuckets(nowMs);
  const existing = memoryBuckets.get(bucketKey);
  const previousCount = existing && existing.expiresAtMs > nowMs ? existing.count : 0;
  const decision = evaluateFixedWindowRateLimit({
    currentCount: previousCount,
    limit: params.policy.limit,
    windowStartMs,
    windowSeconds: params.policy.windowSeconds,
    nowMs,
  });
  memoryBuckets.set(bucketKey, {
    count: previousCount + 1,
    windowStartMs,
    expiresAtMs,
  });

  return {
    ...decision,
    source: 'memory',
  };
}

export function buildRateLimitExceededResponse(result: RateLimitCheckResult): NextResponse {
  return NextResponse.json(
    {
      code: 'RATE_LIMITED',
      error: 'Too many requests. Please wait a moment before trying again.',
      retryAfterSeconds: result.retryAfterSeconds,
    },
    {
      status: 429,
      headers: {
        'Cache-Control': 'private, no-store, max-age=0, must-revalidate',
        'X-Robots-Tag': 'noindex, nofollow, noarchive',
        'Retry-After': String(result.retryAfterSeconds),
        'X-RateLimit-Limit': String(result.limit),
        'X-RateLimit-Remaining': '0',
        'X-RateLimit-Reset': String(result.resetAtSeconds),
      },
    }
  );
}
