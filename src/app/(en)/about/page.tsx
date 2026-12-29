import type { Metadata } from 'next';
import { AboutPageView } from '@/components/pages/LegalPagesView';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  locale: 'en',
  pathWithoutLocale: '/about',
  title: 'About ZunifyImage — 64+ Private Browser Image Tools',
  description:
    'Learn how ZunifyImage processes 64+ image conversion, compression (50KB/100KB), HEIC, AVIF, and resize tools locally on your device using WebAssembly and open-source codecs.',
  ogBadge: 'About ZunifyImage',
  keywords: [
    'about ZunifyImage',
    'private browser image tools',
    'client-side WebAssembly image converter',
    'Zunify LLC image tools',
    'no upload image compressor',
  ],
});

export default function AboutPage() {
  return <AboutPageView locale="en" />;
}
