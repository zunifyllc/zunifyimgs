export interface RateLimitPolicy {
  scope: string;
  limit: number;
  windowSeconds: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  limit: number;
  resetAtSeconds: number;
  retryAfterSeconds: number;
}

export const RATE_LIMIT_POLICIES = {
  authSignUp: { scope: 'auth:sign-up', limit: 8, windowSeconds: 600 },
  authSignIn: { scope: 'auth:sign-in', limit: 15, windowSeconds: 600 },
  authPasswordReset: { scope: 'auth:password-reset', limit: 6, windowSeconds: 900 },
  authChangePassword: { scope: 'auth:change-password', limit: 8, windowSeconds: 900 },
  authVerification: { scope: 'auth:verify', limit: 6, windowSeconds: 900 },
  authSensitive: { scope: 'auth:sensitive', limit: 20, windowSeconds: 600 },
  assetUpload: { scope: 'assets:upload', limit: 30, windowSeconds: 300 },
  assetDelete: { scope: 'assets:delete', limit: 40, windowSeconds: 300 },
  projectWrite: { scope: 'projects:write', limit: 60, windowSeconds: 300 },
  profileWrite: { scope: 'profile:write', limit: 30, windowSeconds: 300 },
  avatarUpload: { scope: 'profile:avatar', limit: 12, windowSeconds: 600 },
  favoritesWrite: { scope: 'favorites:write', limit: 90, windowSeconds: 300 },
  historyWrite: { scope: 'history:write', limit: 120, windowSeconds: 300 },
  accountDelete: { scope: 'account:delete', limit: 5, windowSeconds: 3600 },
} as const satisfies Record<string, RateLimitPolicy>;

/**
 * Pure fixed-window rate-limit decision helper (unit-testable without DB/IO).
 */
export function evaluateFixedWindowRateLimit(params: {
  currentCount: number;
  limit: number;
  windowStartMs: number;
  windowSeconds: number;
  nowMs: number;
}): RateLimitDecision {
  const nextCount = params.currentCount + 1;
  const resetMs = params.windowStartMs + params.windowSeconds * 1000;
  const resetAtSeconds = Math.ceil(resetMs / 1000);
  const retryAfterSeconds = Math.max(1, Math.ceil((resetMs - params.nowMs) / 1000));
  const allowed = nextCount <= params.limit;
  const remaining = Math.max(0, params.limit - nextCount);

  return {
    allowed,
    remaining,
    limit: params.limit,
    resetAtSeconds,
    retryAfterSeconds: allowed ? 0 : retryAfterSeconds,
  };
}
