import type { Metadata } from 'next';
import { MediaLibraryView } from '@/components/account/MediaLibraryView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'en',
  pathWithoutLocale: '/images',
  title: 'My Images — ZunifyImage',
  description: 'Manage your private uploaded images and open them in the ZunifyImage editor.',
  indexable: false,
});

export default function ImagesPage() {
  return <MediaLibraryView locale="en" />;
}
