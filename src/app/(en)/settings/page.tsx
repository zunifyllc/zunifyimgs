import type { Metadata } from 'next';
import { SettingsView } from '@/components/account/SettingsView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'en',
  pathWithoutLocale: '/settings',
  title: 'Account Settings — ZunifyImage',
  description: 'Configure your ZunifyImage account preferences, profile, security, and privacy settings.',
  indexable: false,
});

export default function SettingsPage() {
  return <SettingsView locale="en" />;
}
