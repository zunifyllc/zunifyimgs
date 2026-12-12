import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { userProfiles } from '@/db/schema';
import { getCloudServiceStatus } from '@/lib/cloud/env';
import { getServerUser } from '@/lib/auth/server';
import { privateJson } from '@/lib/cloud/http';

export const dynamic = 'force-dynamic';

export async function GET() {
  const services = getCloudServiceStatus();
  const user = services.auth ? await getServerUser() : null;

  let profile: {
    fullName: string;
    displayName: string;
    avatarAssetId: string | null;
    avatarUrl: string | null;
    preferredLanguage: 'en' | 'es';
    preferredTheme: 'system' | 'light' | 'dark';
  } | null = null;

  if (user && services.database) {
    const db = getDb();
    if (db) {
      try {
        const [row] = await db
          .select()
          .from(userProfiles)
          .where(eq(userProfiles.userId, user.id))
          .limit(1);
        if (row) {
          profile = {
            fullName: row.fullName,
            displayName: row.displayName,
            avatarAssetId: row.avatarAssetId,
            avatarUrl: row.avatarAssetId
              ? `/api/assets/${row.avatarAssetId}/content?variant=original`
              : null,
            preferredLanguage: row.preferredLanguage === 'es' ? 'es' : 'en',
            preferredTheme:
              row.preferredTheme === 'light' || row.preferredTheme === 'dark'
                ? row.preferredTheme
                : 'system',
          };
        }
      } catch {
        // Table may not be migrated yet in older environments; stay resilient.
      }
    }
  }

  return privateJson({
    services: {
      database: services.database,
      auth: services.auth,
      storage: services.storage,
      encryption: services.encryption,
      cron: services.cron,
      allConfigured: services.allConfigured,
      missingVariables: services.missingVariables,
      maxUploadBytes: services.maxUploadBytes,
      configuredQuotaBytes: services.configuredQuotaBytes,
    },
    authenticated: Boolean(user),
    user: user
      ? {
          id: user.id,
          email: user.email,
          name: profile?.displayName || profile?.fullName || user.name,
          fullName: profile?.fullName || user.name || '',
          displayName: profile?.displayName || user.name || '',
          emailVerified: user.emailVerified,
          createdAt: user.createdAt,
          sessionCreatedAt: user.sessionCreatedAt,
          avatarUrl: profile?.avatarUrl ?? null,
          preferredLanguage: profile?.preferredLanguage ?? 'en',
          preferredTheme: profile?.preferredTheme ?? 'system',
        }
      : null,
  });
}
