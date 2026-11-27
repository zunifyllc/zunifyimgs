import type { Metadata } from 'next';
import { ContactPageView } from '@/components/pages/LegalPagesView';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  locale: 'en',
  pathWithoutLocale: '/contact',
  title: 'Contact ZunifyImage',
  description: 'Contact Zunify LLC support at zunifytechllc@gmail.com for ZunifyImage questions or bug reports.',
});

export default function ContactPage() {
  return <ContactPageView locale="en" />;
}
