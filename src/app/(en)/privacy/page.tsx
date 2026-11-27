import type { Metadata } from 'next';
import { PrivacyPageView } from '@/components/pages/LegalPagesView';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  locale: 'en',
  pathWithoutLocale: '/privacy',
  title: 'Privacy Policy — ZunifyImage',
  description: 'How ZunifyImage keeps photos on your device with zero uploads, isolated tool workspaces, and consent-gated public ads.',
});

export default function PrivacyPage() {
  return <PrivacyPageView locale="en" />;
}
