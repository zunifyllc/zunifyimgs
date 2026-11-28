import type { Metadata } from 'next';
import { ProjectsDashboardView } from '@/components/account/ProjectsDashboardView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'es',
  pathWithoutLocale: '/projects',
  title: 'Mis proyectos — ZunifyImage',
  description: 'Reabre, renombra y gestiona tus proyectos guardados en ZunifyImage.',
  indexable: false,
});

export default function EsProjectsPage() {
  return <ProjectsDashboardView locale="es" />;
}
