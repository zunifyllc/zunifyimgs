import type { Metadata } from 'next';
import { AboutPageView } from '@/components/pages/LegalPagesView';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  locale: 'es',
  pathWithoutLocale: '/about',
  title: 'Acerca de ZunifyImage',
  description: 'Conoce cómo ZunifyImage procesa imágenes localmente en tu dispositivo con códecs propios de código abierto.',
});

export default function SpanishAboutPage() {
  return <AboutPageView locale="es" />;
}
