import type { Metadata } from 'next';
import { HomePageView } from '@/components/pages/HomePageView';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { buildPageMetadata } from '@/lib/seo';

const dict = getDictionary('en');

export const metadata: Metadata = buildPageMetadata({
  locale: 'en',
  pathWithoutLocale: '/',
  title: dict.home.title,
  description: dict.home.metaDescription,
});

export default function HomePage() {
  return <HomePageView locale="en" />;
}
