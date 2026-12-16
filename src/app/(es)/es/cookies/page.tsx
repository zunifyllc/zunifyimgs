import type { Metadata } from 'next';
import { CookiesPageView } from '@/components/pages/LegalPagesView';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  locale: 'es',
  pathWithoutLocale: '/cookies',
  title: 'Política de Cookies — ZunifyImage',
  description: 'Consulta cómo ZunifyImage utiliza almacenamiento local, cookies de sesión y publicidad.',
  indexable: false,
});

export default function SpanishCookiesPage() {
  return <CookiesPageView locale="es" />;
}
