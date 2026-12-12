import type { Metadata } from 'next';
import { DashboardView } from '@/components/account/DashboardView';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  locale: 'es',
  pathWithoutLocale: '/dashboard',
  title: 'Panel de cuenta — ZunifyImage',
  description: 'Administra tus proyectos de ZunifyImage, imágenes privadas, herramientas favoritas y preferencias.',
  indexable: false,
});

export default function EsDashboardPage() {
  return <DashboardView locale="es" />;
}
