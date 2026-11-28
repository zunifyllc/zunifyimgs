import { createRouteHandler } from 'uploadthing/next';
import { NextRequest } from 'next/server';
import { zunifyUploadRouter } from './core';
import { getUploadthingToken } from '@/lib/cloud/env';
import { privateJson } from '@/lib/cloud/http';

function createHandlers() {
  const token = getUploadthingToken();
  if (!token) return null;
  return createRouteHandler({
    router: zunifyUploadRouter,
    config: { token },
  });
}

export async function GET(req: NextRequest) {
  const handlers = createHandlers();
  if (!handlers) {
    return privateJson(
      { code: 'STORAGE_NOT_CONFIGURED', error: 'Uploadthing storage is not configured yet.' },
      503
    );
  }
  return handlers.GET(req);
}

export async function POST(req: NextRequest) {
  const handlers = createHandlers();
  if (!handlers) {
    return privateJson(
      { code: 'STORAGE_NOT_CONFIGURED', error: 'Uploadthing storage is not configured yet.' },
      503
    );
  }
  return handlers.POST(req);
}
