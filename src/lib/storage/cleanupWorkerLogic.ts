export const CLEANUP_MAX_ATTEMPTS = 8;
export const CLEANUP_DEFAULT_BATCH_SIZE = 25;
export const CLEANUP_MAX_BATCH_SIZE = 100;
export const CLEANUP_LOCK_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes

/**
 * Computes exponential retry backoff in seconds for failed storage cleanup jobs:
 * 60s, 120s, 240s, 480s, 960s, 1920s, capped at 21600s (6 hours).
 */
export function computeCleanupRetryDelaySeconds(attempts: number): number {
  const safeAttempt = Math.max(1, Math.min(20, Math.floor(attempts)));
  const seconds = 60 * Math.pow(2, safeAttempt - 1);
  return Math.min(seconds, 6 * 60 * 60);
}

export function computeNextRetryDate(attempts: number, nowMs = Date.now()): Date {
  return new Date(nowMs + computeCleanupRetryDelaySeconds(attempts) * 1000);
}

export function evaluateCleanupJobOutcome(params: {
  attemptsAfterRun: number;
  succeeded: boolean;
  maxAttempts?: number;
  nowMs?: number;
}): {
  nextStatus: 'completed' | 'pending' | 'failed';
  nextRetryAt: Date | null;
} {
  if (params.succeeded) {
    return { nextStatus: 'completed', nextRetryAt: null };
  }
  const maxAttempts = params.maxAttempts ?? CLEANUP_MAX_ATTEMPTS;
  if (params.attemptsAfterRun >= maxAttempts) {
    return { nextStatus: 'failed', nextRetryAt: null };
  }
  return {
    nextStatus: 'pending',
    nextRetryAt: computeNextRetryDate(params.attemptsAfterRun, params.nowMs),
  };
}

/**
 * Pure reference safety check: a provider key must NEVER be deleted from storage
 * if any active media_assets row still references it (as primary or preview key).
 */
export function isProviderKeyStillReferenced(
  providerFileKey: string,
  activeAssets: Array<{
    providerFileKey: string;
    previewFileKey: string | null;
  }>
): boolean {
  if (!providerFileKey) return false;
  return activeAssets.some(
    (asset) =>
      asset.providerFileKey === providerFileKey ||
      asset.previewFileKey === providerFileKey
  );
}

export function clampCleanupBatchSize(raw: number | null | undefined): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return CLEANUP_DEFAULT_BATCH_SIZE;
  }
  return Math.max(1, Math.min(CLEANUP_MAX_BATCH_SIZE, Math.floor(raw)));
}
