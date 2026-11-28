import 'server-only';

import { neon } from '@neondatabase/serverless';
import { drizzle, type NeonHttpDatabase } from 'drizzle-orm/neon-http';
import { getDatabaseUrl } from '@/lib/cloud/env';
import * as schema from './schema';

export type ZunifyDb = NeonHttpDatabase<typeof schema>;
export type DatabaseClient = ZunifyDb;

let cachedDb: ZunifyDb | null = null;
let cachedUrl: string | null = null;

/**
 * Returns a Drizzle ORM client backed by Neon's pooled HTTP driver.
 * Returns null cleanly when DATABASE_URL is not yet configured.
 */
export function getDb(): ZunifyDb | null {
  const url = getDatabaseUrl();
  if (!url) return null;

  if (!cachedDb || cachedUrl !== url) {
    const sql = neon(url);
    cachedDb = drizzle(sql, { schema });
    cachedUrl = url;
  }

  return cachedDb;
}

export function requireDb(): ZunifyDb {
  const db = getDb();
  if (!db) {
    throw new Error('DATABASE_NOT_CONFIGURED');
  }
  return db;
}

export { schema };
