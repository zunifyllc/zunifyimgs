import type { Metadata } from 'next';
import { AboutPageView } from '@/components/pages/LegalPagesView';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  locale: 'es',
  pathWithoutLocale: '/about',
  title: 'Acerca de ZunifyImage — 64+ Herramientas Privadas de Imagen',
  description:
    'Conoce cómo ZunifyImage procesa más de 64 herramientas de conversión, compresión (50KB/100KB), HEIC, AVIF y edición localmente en tu dispositivo con WebAssembly.',
  ogBadge: 'Acerca de ZunifyImage',
  keywords: [
    'acerca de ZunifyImage',
    'herramientas privadas de imagen en navegador',
    'convertidor WebAssembly sin subir archivos',
    'Zunify LLC',
  ],
});

export default function SpanishAboutPage() {
  return <AboutPageView locale="es" />;
}
