import 'server-only';

import { createNeonAuth, type NeonAuth } from '@neondatabase/auth/next/server';
import { getNeonAuthConfig } from '@/lib/cloud/env';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string | null;
}

let cachedAuth: NeonAuth | null = null;
let cachedKey: string | null = null;

/**
 * Returns the configured Neon Auth server instance, or null if NEON_AUTH_BASE_URL
 * or NEON_AUTH_COOKIE_SECRET is not configured yet.
 */
export function getNeonAuth(): NeonAuth | null {
  const cfg = getNeonAuthConfig();
  if (!cfg) return null;

  const cacheKey = `${cfg.baseUrl}:${cfg.cookieSecret.length}`;
  if (!cachedAuth || cachedKey !== cacheKey) {
    cachedAuth = createNeonAuth({
      baseUrl: cfg.baseUrl,
      cookies: {
        secret: cfg.cookieSecret,
        sessionDataTtl: 300,
      },
      logLevel: 'warn',
    });
    cachedKey = cacheKey;
  }

  return cachedAuth;
}

/**
 * Reads and verifies the current session strictly on the server via Neon Auth cookies.
 * Never trusts client-supplied user IDs.
 */
export async function getServerUser(): Promise<AuthenticatedUser | null> {
  const auth = getNeonAuth();
  if (!auth) return null;

  try {
    const result = await auth.getSession();
    const user = result?.data?.user;
    if (!user || typeof user.id !== 'string' || !user.id) {
      return null;
    }
    return {
      id: user.id,
      email: typeof user.email === 'string' ? user.email : '',
      name: typeof user.name === 'string' && user.name.trim().length > 0 ? user.name.trim() : null,
    };
  } catch {
    return null;
  }
}
