import type { Metadata } from 'next';
import { GuidesIndexPageView } from '@/components/pages/GuidesPageViews';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { buildPageMetadata } from '@/lib/seo';

const dict = getDictionary('en');

export const metadata: Metadata = buildPageMetadata({
  locale: 'en',
  pathWithoutLocale: '/guides',
  title: dict.guides.pageTitle,
  description: dict.guides.metaDescription,
});

export default function GuidesIndexPage() {
  return <GuidesIndexPageView locale="en" />;
}
