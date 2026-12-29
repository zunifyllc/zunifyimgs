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
    return { title: 'Guide Not Found', robots: { index: false, follow: false } };
  }
  return buildPageMetadata({
    locale: 'en',
    pathWithoutLocale: `/guides/${guide.slug}`,
    title: `${guide.title.en} — ZunifyImage`,
    description: guide.metaDescription.en,
    type: 'article',
    ogBadge: 'Image Optimization Guide',
    keywords: [
      guide.title.en,
      guide.matchingToolSlug.replace(/-/g, ' '),
      guide.matchingToolLabel.en,
      `${guide.matchingToolSlug.replace(/-/g, ' ')} guide`,
      'online image optimization guide',
      'free browser image tools',
      'ZunifyImage',
    ],
  });
}

export default async function GuideDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) {
    notFound();
  }
  return <GuideDetailPageView locale="en" guide={guide} />;
}
