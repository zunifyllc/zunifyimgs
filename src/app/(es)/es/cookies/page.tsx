import type { Metadata } from 'next';
import { CookiesPageView } from '@/components/pages/LegalPagesView';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  locale: 'es',
  pathWithoutLocale: '/cookies',
  title: 'Preferencias de Cookies — ZunifyImage',
  description: 'Administra tus preferencias de cookies y anuncios en páginas públicas de ZunifyImage.',
  indexable: false,
});

export default function SpanishCookiesPage() {
  return <CookiesPageView locale="es" />;
}
