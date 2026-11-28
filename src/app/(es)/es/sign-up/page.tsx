import type { Metadata } from 'next';
import { AuthPageView } from '@/components/account/AuthPageView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'es',
  pathWithoutLocale: '/sign-up',
  title: 'Crear cuenta — ZunifyImage',
  description: 'Crea una cuenta de ZunifyImage para guardar imágenes privadas y reabrir proyectos editables.',
  indexable: false,
});

export default function EsSignUpPage() {
  return <AuthPageView locale="es" mode="sign-up" />;
}
