import { NextRequest } from 'next/server';
import { getNeonAuth } from '@/lib/auth/server';
import {
  getAuthProxyRateLimitPolicy,
  isAuthProxyPathAllowed,
  type AuthProxyMethod,
} from '@/lib/auth/proxyPolicy';
import { getCloudServiceStatus } from '@/lib/cloud/env';
import { enforceRateLimit, privateJson, verifySameOrigin } from '@/lib/cloud/http';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ path: string[] }>;
}

function unconfiguredResponse() {
  const status = getCloudServiceStatus();
  return privateJson(
    {
      code: 'AUTH_NOT_CONFIGURED',
      error: 'Authentication is temporarily unavailable in this environment.',
      missingVariables: status.missingVariables,
    },
    503
  );
}

async function handle(
  method: AuthProxyMethod,
  req: NextRequest,
  context: RouteContext
) {
  const { path } = await context.params;
  const check = isAuthProxyPathAllowed(method, path);
  if (!check.allowed) {
    return privateJson(
      {
        code: 'AUTH_ENDPOINT_NOT_ALLOWED',
        error: 'This authentication endpoint is not enabled.',
      },
      404
    );
  }

  if (method !== 'GET' && !verifySameOrigin(req)) {
    return privateJson(
      {
        code: 'FORBIDDEN_ORIGIN',
        error: 'Cross-origin authentication request blocked.',
      },
      403
    );
  }

  const ratePolicy = getAuthProxyRateLimitPolicy(method, check.normalizedPath);
  if (ratePolicy) {
    const limited = await enforceRateLimit(req, ratePolicy);
    if (limited) return limited;
  }

  const auth = getNeonAuth();
  if (!auth) {
    return unconfiguredResponse();
  }

  const handlers = auth.handler();
  const response = await handlers[method](req, context);
  response.headers.set('Cache-Control', 'private, no-store, max-age=0, must-revalidate');
  response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  return response;
}

export async function GET(req: NextRequest, context: RouteContext) {
  return handle('GET', req, context);
}

export async function POST(req: NextRequest, context: RouteContext) {
  return handle('POST', req, context);
}

export async function PUT(req: NextRequest, context: RouteContext) {
  return handle('PUT', req, context);
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  return handle('DELETE', req, context);
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  return handle('PATCH', req, context);
}
