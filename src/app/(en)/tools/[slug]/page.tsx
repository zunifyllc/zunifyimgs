import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ToolWorkspacePageView } from '@/components/pages/ToolWorkspacePageView';
import { getToolBySlug, localizeTool, TOOL_REGISTRY } from '@/lib/tools/registry';
import { buildPageMetadata } from '@/lib/seo';

export function generateStaticParams() {
  return TOOL_REGISTRY.map((tool) => ({ slug: tool.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const raw = getToolBySlug(slug);
  if (!raw) {
    return { title: 'Tool Not Found', robots: { index: false, follow: false } };
  }
  const tool = localizeTool(raw, 'en');
  return buildPageMetadata({
    locale: 'en',
    pathWithoutLocale: `/tools/${tool.slug}`,
    title: `${tool.name} — Free Online Tool | ZunifyImage`,
    description: tool.description,
    indexable: tool.indexable,
    ogBadge: `Free ${tool.category.toUpperCase()} Tool`,
    keywords: [
      tool.name,
      `${tool.name} online`,
      `free ${tool.name.toLowerCase()}`,
      ...tool.acceptedInputs.map((ext) => `${ext} image tool`),
      ...tool.searchAliases,
      tool.outputLabel,
      `${tool.name.toLowerCase()} without uploading`,
      'no watermark',
      'client-side image tool',
      `${tool.category} image tool`,
      'private browser image tool',
      'ZunifyImage',
    ],
  });
}

export default async function ToolWorkspacePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const raw = getToolBySlug(slug);
  if (!raw) {
    notFound();
  }
  const tool = localizeTool(raw, 'en');
  return <ToolWorkspacePageView tool={tool} />;
}
