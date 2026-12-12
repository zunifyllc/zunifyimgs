import type { Metadata } from 'next';
import { FavoritesView } from '@/components/account/FavoritesView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'es',
  pathWithoutLocale: '/favorites',
  title: 'Herramientas favoritas — ZunifyImage',
  description: 'Acceso rápido a tus herramientas favoritas de ZunifyImage.',
  indexable: false,
});

export default function EsFavoritesPage() {
  return <FavoritesView locale="es" />;
}
