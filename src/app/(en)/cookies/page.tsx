import type { Metadata } from 'next';
import { CookiesPageView } from '@/components/pages/LegalPagesView';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  locale: 'en',
  pathWithoutLocale: '/cookies',
  title: 'Cookie Preferences — ZunifyImage',
  description: 'Manage your public-page advertising and cookie consent preferences for ZunifyImage.',
  indexable: false,
});

export default function CookiesPage() {
  return <CookiesPageView locale="en" />;
}
