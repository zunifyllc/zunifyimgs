import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { GuideDetailPageView } from '@/components/pages/GuidesPageViews';
import { getGuideBySlug, GUIDES } from '@/lib/guides/content';
import { buildPageMetadata } from '@/lib/seo';

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) {
    return { title: 'Guía no encontrada', robots: { index: false, follow: false } };
  }
  return buildPageMetadata({
    locale: 'es',
    pathWithoutLocale: `/guides/${guide.slug}`,
    title: `${guide.title.es} — ZunifyImage`,
    description: guide.metaDescription.es,
    type: 'article',
    ogBadge: 'Guía de Imágenes',
    keywords: [
      guide.title.es,
      guide.matchingToolSlug.replace(/-/g, ' '),
      guide.matchingToolLabel.es,
      'guía optimización de imágenes',
      'herramientas de imagen gratis',
      'ZunifyImage',
    ],
  });
}

export default async function SpanishGuideDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) {
    notFound();
  }
  return <GuideDetailPageView locale="es" guide={guide} />;
}
