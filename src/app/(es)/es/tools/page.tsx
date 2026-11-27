import type { Metadata } from 'next';
import { ToolsDirectoryPageView } from '@/components/pages/ToolsDirectoryPageView';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { buildPageMetadata } from '@/lib/seo';

const dict = getDictionary('es');

export const metadata: Metadata = buildPageMetadata({
  locale: 'es',
  pathWithoutLocale: '/tools',
  title: dict.directory.pageTitle,
  description: dict.directory.metaDescription,
});

export default function SpanishToolsDirectoryPage() {
  return <ToolsDirectoryPageView locale="es" />;
}
