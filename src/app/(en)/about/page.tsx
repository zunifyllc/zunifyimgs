import type { Metadata } from 'next';
import { AboutPageView } from '@/components/pages/LegalPagesView';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  locale: 'en',
  pathWithoutLocale: '/about',
  title: 'About ZunifyImage',
  description: 'Learn how ZunifyImage processes images locally on your device using browser APIs and self-hosted open-source codecs.',
});

export default function AboutPage() {
  return <AboutPageView locale="en" />;
}
