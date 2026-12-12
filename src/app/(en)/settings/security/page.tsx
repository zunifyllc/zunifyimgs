import type { Metadata } from 'next';
import { SecuritySettingsView } from '@/components/account/SecuritySettingsView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'en',
  pathWithoutLocale: '/settings/security',
  title: 'Security & Password — ZunifyImage',
  description: 'Manage your password, email verification, active sessions, and account deletion on ZunifyImage.',
  indexable: false,
});

export default function SecuritySettingsPage() {
  return <SecuritySettingsView locale="en" />;
}
