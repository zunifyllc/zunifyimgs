import type { Metadata } from 'next';
import { MediaLibraryView } from '@/components/account/MediaLibraryView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'es',
  pathWithoutLocale: '/images',
  title: 'Mis imágenes — ZunifyImage',
  description: 'Gestiona tus imágenes privadas subidas y ábrelas en el editor de ZunifyImage.',
  indexable: false,
});

export default function EsImagesPage() {
  return <MediaLibraryView locale="es" />;
}
