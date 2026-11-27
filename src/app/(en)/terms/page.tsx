import type { Metadata } from 'next';
import { TermsPageView } from '@/components/pages/LegalPagesView';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  locale: 'en',
  pathWithoutLocale: '/terms',
  title: 'Terms of Use — ZunifyImage',
  description: 'Terms of use for ZunifyImage on-device browser image tools published by Zunify LLC.',
});

export default function TermsPage() {
  return <TermsPageView locale="en" />;
}
