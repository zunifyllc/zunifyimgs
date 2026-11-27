import type { Metadata } from 'next';
import { ContactPageView } from '@/components/pages/LegalPagesView';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  locale: 'es',
  pathWithoutLocale: '/contact',
  title: 'Contacto — ZunifyImage',
  description: 'Contacta con el soporte de Zunify LLC en zunifytechllc@gmail.com para consultas sobre ZunifyImage.',
});

export default function SpanishContactPage() {
  return <ContactPageView locale="es" />;
}
