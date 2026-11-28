import type { Metadata } from 'next';
import { ProjectsDashboardView } from '@/components/account/ProjectsDashboardView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'en',
  pathWithoutLocale: '/projects',
  title: 'My Projects — ZunifyImage',
  description: 'Reopen, rename, and manage your saved ZunifyImage photo editing projects.',
  indexable: false,
});

export default function ProjectsPage() {
  return <ProjectsDashboardView locale="en" />;
}
