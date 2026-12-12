import type { Metadata } from 'next';
import { SecuritySettingsView } from '@/components/account/SecuritySettingsView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'es',
  pathWithoutLocale: '/settings/security',
  title: 'Seguridad y contraseña — ZunifyImage',
  description: 'Administra tu contraseña, verificación de correo, sesiones activas y eliminación de cuenta en ZunifyImage.',
  indexable: false,
});

export default function EsSecuritySettingsPage() {
  return <SecuritySettingsView locale="es" />;
}
