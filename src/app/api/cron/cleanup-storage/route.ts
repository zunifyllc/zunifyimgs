import { timingSafeEqual } from 'node:crypto';
import { NextRequest } from 'next/server';
import { getCronSecret } from '@/lib/cloud/env';
import { privateJson } from '@/lib/cloud/http';
import { runStorageCleanupBatch } from '@/lib/storage/cleanupWorker';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function verifyCronAuthorization(req: NextRequest): { ok: true } | { ok: false; status: 401 | 503; code: string; error: string } {
  const configuredSecret = getCronSecret();
  if (!configuredSecret) {
    return {
      ok: false,
      status: 503,
      code: 'CRON_NOT_CONFIGURED',
      error: 'Cleanup worker authorization secret is not configured.',
    };
  }

  const authHeader = req.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      ok: false,
      status: 401,
      code: 'UNAUTHORIZED',
      error: 'Missing or invalid authorization token.',
    };
  }

  const supplied = authHeader.slice('Bearer '.length).trim();
  const expectedBuf = Buffer.from(configuredSecret, 'utf8');
  const suppliedBuf = Buffer.from(supplied, 'utf8');

  if (expectedBuf.length !== suppliedBuf.length || !timingSafeEqual(expectedBuf, suppliedBuf)) {
    return {
      ok: false,
      status: 401,
      code: 'UNAUTHORIZED',
      error: 'Invalid authorization token.',
    };
  }

  return { ok: true };
}

async function handleCron(req: NextRequest) {
  const authCheck = verifyCronAuthorization(req);
  if (!authCheck.ok) {
    return privateJson({ code: authCheck.code, error: authCheck.error }, authCheck.status);
  }

  const batchParam = req.nextUrl.searchParams.get('batchSize');
  const parsedBatch = batchParam ? Number.parseInt(batchParam, 10) : undefined;

  try {
    const result = await runStorageCleanupBatch({
      batchSize: Number.isFinite(parsedBatch) ? parsedBatch : undefined,
    });
    return privateJson({ ok: true, result }, 200);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Cleanup execution failed';
    if (message === 'DATABASE_UNAVAILABLE') {
      return privateJson(
        { code: 'DATABASE_UNAVAILABLE', error: 'Database is not configured.' },
        503
      );
    }
    console.error('[cron/cleanup-storage] failure:', message);
    return privateJson(
      { code: 'CLEANUP_WORKER_ERROR', error: 'Storage cleanup batch failed.' },
      500
    );
  }
}

export async function GET(req: NextRequest) {
  return handleCron(req);
}

export async function POST(req: NextRequest) {
  return handleCron(req);
}
