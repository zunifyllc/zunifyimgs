import { RATE_LIMIT_POLICIES, type RateLimitPolicy } from '@/lib/cloud/rateLimitLogic';

export type AuthProxyMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

/**
 * Explicit allowlist of Neon Auth / Better Auth paths required by ZunifyImage.
 * Unneeded endpoints (OAuth provider callbacks, magic link, admin, passkeys, etc.)
 * are blocked at the proxy boundary.
 */
const ALLOWED_AUTH_ROUTES: Readonly<Record<string, ReadonlySet<AuthProxyMethod>>> = {
  'sign-up/email': new Set(['POST']),
  'sign-in/email': new Set(['POST']),
  'sign-out': new Set(['POST']),
  'get-session': new Set(['GET']),
  session: new Set(['GET']),
  token: new Set(['GET']),
  ok: new Set(['GET']),
  'request-password-reset': new Set(['POST']),
  'forget-password': new Set(['POST']),
  'reset-password': new Set(['POST']),
  'change-password': new Set(['POST']),
  'send-verification-email': new Set(['POST']),
  'verify-email': new Set(['GET', 'POST']),
  'list-sessions': new Set(['GET']),
  'revoke-session': new Set(['POST']),
  'revoke-other-sessions': new Set(['POST']),
  'revoke-sessions': new Set(['POST']),
  'update-user': new Set(['POST']),
  'delete-user': new Set(['POST']),
};

export function normalizeAuthProxyPath(segments: string[] | undefined): string {
  if (!segments || segments.length === 0) return '';
  return segments
    .map((segment) => segment.trim().toLowerCase())
    .filter(Boolean)
    .join('/');
}

export function isAuthProxyPathAllowed(
  method: AuthProxyMethod,
  segments: string[] | undefined
): { allowed: boolean; normalizedPath: string } {
  const normalizedPath = normalizeAuthProxyPath(segments);
  if (!normalizedPath || normalizedPath.includes('..') || normalizedPath.includes('\\')) {
    return { allowed: false, normalizedPath };
  }
  const allowedMethods = ALLOWED_AUTH_ROUTES[normalizedPath];
  return {
    allowed: Boolean(allowedMethods && allowedMethods.has(method)),
    normalizedPath,
  };
}

export function getAuthProxyRateLimitPolicy(
  method: AuthProxyMethod,
  normalizedPath: string
): RateLimitPolicy | null {
  if (method !== 'POST') return null;
  switch (normalizedPath) {
    case 'sign-up/email':
      return RATE_LIMIT_POLICIES.authSignUp;
    case 'sign-in/email':
      return RATE_LIMIT_POLICIES.authSignIn;
    case 'request-password-reset':
    case 'forget-password':
    case 'reset-password':
      return RATE_LIMIT_POLICIES.authPasswordReset;
    case 'change-password':
      return RATE_LIMIT_POLICIES.authChangePassword;
    case 'send-verification-email':
    case 'verify-email':
      return RATE_LIMIT_POLICIES.authVerification;
    case 'delete-user':
      return RATE_LIMIT_POLICIES.accountDelete;
    case 'revoke-session':
    case 'revoke-other-sessions':
    case 'revoke-sessions':
    case 'update-user':
      return RATE_LIMIT_POLICIES.authSensitive;
    default:
      return null;
  }
}
