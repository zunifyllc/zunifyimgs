import type { Metadata } from 'next';
import { HistoryView } from '@/components/account/HistoryView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'es',
  pathWithoutLocale: '/history',
  title: 'Historial reciente — ZunifyImage',
  description: 'Consulta y borra tu historial privado de herramientas usadas recientemente en ZunifyImage.',
  indexable: false,
});

export default function EsHistoryPage() {
  return <HistoryView locale="es" />;
}
