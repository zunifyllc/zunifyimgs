import type { Metadata } from 'next';
import { CookiesPageView } from '@/components/pages/LegalPagesView';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  locale: 'en',
  pathWithoutLocale: '/cookies',
  title: 'Cookies Policy — ZunifyImage',
  description: 'Learn how ZunifyImage uses browser storage, session cookies, and advertising.',
  indexable: false,
});

export default function CookiesPage() {
  return <CookiesPageView locale="en" />;
}
