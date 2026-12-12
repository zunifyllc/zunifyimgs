import type { Metadata } from 'next';
import { ProfileView } from '@/components/account/ProfileView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'es',
  pathWithoutLocale: '/profile',
  title: 'Configuración de perfil — ZunifyImage',
  description: 'Actualiza tu perfil de ZunifyImage, foto de perfil y preferencias de idioma o tema.',
  indexable: false,
});

export default function EsProfilePage() {
  return <ProfileView locale="es" />;
}
