import type { Metadata } from 'next';
import { AuthPageView } from '@/components/account/AuthPageView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'es',
  pathWithoutLocale: '/sign-in',
  title: 'Iniciar sesión — ZunifyImage',
  description: 'Inicia sesión en tu cuenta de ZunifyImage para abrir tus imágenes privadas y proyectos guardados.',
  indexable: false,
});

export default function EsSignInPage() {
  return <AuthPageView locale="es" mode="sign-in" />;
}
