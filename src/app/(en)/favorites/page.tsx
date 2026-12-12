import type { Metadata } from 'next';
import { FavoritesView } from '@/components/account/FavoritesView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'en',
  pathWithoutLocale: '/favorites',
  title: 'Favorite Tools — ZunifyImage',
  description: 'Quick access to your starred ZunifyImage image tools.',
  indexable: false,
});

export default function FavoritesPage() {
  return <FavoritesView locale="en" />;
}
