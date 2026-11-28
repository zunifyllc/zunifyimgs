import type { Metadata } from 'next';
import { AuthPageView } from '@/components/account/AuthPageView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'es',
  pathWithoutLocale: '/forgot-password',
  title: 'Restablecer contraseña — ZunifyImage',
  description: 'Solicita o completa el restablecimiento de contraseña para tu cuenta de ZunifyImage.',
  indexable: false,
});

export default function EsForgotPasswordPage() {
  return <AuthPageView locale="es" mode="forgot-password" />;
}
