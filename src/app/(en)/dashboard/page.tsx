import type { Metadata } from 'next';
import { DashboardView } from '@/components/account/DashboardView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'en',
  pathWithoutLocale: '/dashboard',
  title: 'Account Dashboard — ZunifyImage',
  description: 'Manage your ZunifyImage projects, private images, favorite tools, and account preferences.',
  indexable: false,
});

export default function DashboardPage() {
  return <DashboardView locale="en" />;
}
