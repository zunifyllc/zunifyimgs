import { getCloudServiceStatus } from '@/lib/cloud/env';
import { getServerUser } from '@/lib/auth/server';
import { privateJson } from '@/lib/cloud/http';

export const dynamic = 'force-dynamic';

export async function GET() {
  const services = getCloudServiceStatus();
  const user = services.auth ? await getServerUser() : null;

  return privateJson({
    services: {
      database: services.database,
      auth: services.auth,
      storage: services.storage,
      allConfigured: services.allConfigured,
      missingVariables: services.missingVariables,
    },
    authenticated: Boolean(user),
    user: user
      ? {
          id: user.id,
          email: user.email,
          name: user.name,
        }
      : null,
  });
}
