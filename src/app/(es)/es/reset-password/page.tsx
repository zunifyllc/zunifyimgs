import type { Metadata } from 'next';
import { AuthPageView } from '@/components/account/AuthPageView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'es',
  pathWithoutLocale: '/reset-password',
  title: 'Restablecer contraseña — ZunifyImage',
  description: 'Establece una nueva contraseña para tu cuenta de ZunifyImage.',
  indexable: false,
});

export default function EsResetPasswordPage() {
  return <AuthPageView locale="es" mode="reset-password" />;
}
