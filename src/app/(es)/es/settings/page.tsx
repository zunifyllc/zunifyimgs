import type { Metadata } from 'next';
import { SettingsView } from '@/components/account/SettingsView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'es',
  pathWithoutLocale: '/settings',
  title: 'Ajustes de cuenta — ZunifyImage',
  description: 'Configura tus preferencias de ZunifyImage, perfil, seguridad y privacidad.',
  indexable: false,
});

export default function EsSettingsPage() {
  return <SettingsView locale="es" />;
}
