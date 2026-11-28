import 'server-only';

import { NextRequest, NextResponse } from 'next/server';
import { getCloudServiceStatus } from '@/lib/cloud/env';
import { getServerUser, type AuthenticatedUser } from '@/lib/auth/server';
import { getDb, type DatabaseClient } from '@/db';

export const PRIVATE_NO_STORE_HEADERS: Record<string, string> = {
  'Cache-Control': 'private, no-store, max-age=0, must-revalidate',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
};

export function privateJson<T>(data: T, status = 200): NextResponse<T> {
  return NextResponse.json(data, {
    status,
    headers: PRIVATE_NO_STORE_HEADERS,
  });
}

/**
 * Verifies same-origin Origin header on mutating browser requests to block cross-site CSRF.
 */
export function verifySameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  if (!origin) {
    // Allow non-browser / same-origin fetch when Origin is omitted, unless Sec-Fetch-Site says cross-site.
    const fetchSite = req.headers.get('sec-fetch-site');
    if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'same-site' && fetchSite !== 'none') {
      return false;
    }
    return true;
  }

  try {
    const originUrl = new URL(origin);
    const reqUrl = new URL(req.url);
    const forwardedHost = req.headers.get('x-forwarded-host') || req.headers.get('host');
    if (forwardedHost && originUrl.host === forwardedHost) {
      return true;
    }
    return originUrl.host === reqUrl.host;
  } catch {
    return false;
  }
}

export type SessionGuardResult =
  | { ok: true; user: AuthenticatedUser; db: DatabaseClient }
  | { ok: false; response: NextResponse };

export async function requireAuthenticatedDb(
  req: NextRequest,
  options?: { requireStorage?: boolean; checkOrigin?: boolean }
): Promise<SessionGuardResult> {
  if (options?.checkOrigin && !verifySameOrigin(req)) {
    return {
      ok: false,
      response: privateJson(
        { code: 'FORBIDDEN_ORIGIN', error: 'Cross-origin request blocked.' },
        403
      ),
    };
  }

  const status = getCloudServiceStatus();
  if (!status.database || !status.auth || (options?.requireStorage && !status.storage)) {
    return {
      ok: false,
      response: privateJson(
        {
          code: 'CLOUD_NOT_CONFIGURED',
          error: 'Cloud account and storage services are not configured yet.',
          missingVariables: status.missingVariables,
        },
        503
      ),
    };
  }

  const user = await getServerUser();
  if (!user) {
    return {
      ok: false,
      response: privateJson(
        { code: 'UNAUTHORIZED', error: 'Sign in required.' },
        401
      ),
    };
  }

  const db = getDb();
  if (!db) {
    return {
      ok: false,
      response: privateJson(
        { code: 'DATABASE_UNAVAILABLE', error: 'Database connection is unavailable.' },
        503
      ),
    };
  }

  return { ok: true, user, db };
}
