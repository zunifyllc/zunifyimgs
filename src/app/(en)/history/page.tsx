import type { Metadata } from 'next';
import { HistoryView } from '@/components/account/HistoryView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'en',
  pathWithoutLocale: '/history',
  title: 'Recent Tool History — ZunifyImage',
  description: 'View and clear your privacy-safe history of recently used ZunifyImage tools.',
  indexable: false,
});

export default function HistoryPage() {
  return <HistoryView locale="en" />;
}
