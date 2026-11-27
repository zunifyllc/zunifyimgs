import type { Metadata } from 'next';
import { TermsPageView } from '@/components/pages/LegalPagesView';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  locale: 'es',
  pathWithoutLocale: '/terms',
  title: 'Términos de Uso — ZunifyImage',
  description: 'Términos de uso de las herramientas locales de imagen ZunifyImage publicadas por Zunify LLC.',
});

export default function SpanishTermsPage() {
  return <TermsPageView locale="es" />;
}
