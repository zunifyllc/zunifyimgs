import { NextRequest } from 'next/server';
import { getNeonAuth } from '@/lib/auth/server';
import { getCloudServiceStatus } from '@/lib/cloud/env';
import { privateJson } from '@/lib/cloud/http';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ path: string[] }>;
}

function unconfiguredResponse() {
  const status = getCloudServiceStatus();
  return privateJson(
    {
      code: 'AUTH_NOT_CONFIGURED',
      error: 'Neon Auth is not configured in this environment yet.',
      missingVariables: status.missingVariables,
    },
    503
  );
}

async function handle(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH',
  req: NextRequest,
  context: RouteContext
) {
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
