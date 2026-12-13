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
    return { title: 'Herramienta no encontrada', robots: { index: false, follow: false } };
  }
  const tool = localizeTool(raw, 'es');
  return buildPageMetadata({
    locale: 'es',
    pathWithoutLocale: `/tools/${tool.slug}`,
    title: `${tool.name} — Gratis Online | ZunifyImage`,
    description: tool.description,
    indexable: tool.indexable,
    ogBadge: 'Herramienta Gratis · Privada',
    keywords: [
      tool.name,
      `${tool.name} gratis online`,
      ...tool.acceptedInputs.map((ext) => `imagen ${ext}`),
      ...tool.searchAliases,
      tool.outputLabel,
      `${tool.name.toLowerCase()} sin subir archivos`,
      'sin marca de agua',
      'editor de fotos privado',
      `herramienta ${tool.category}`,
      'ZunifyImage',
    ],
  });
}

export default async function SpanishToolWorkspacePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const raw = getToolBySlug(slug);
  if (!raw) {
    notFound();
  }
  const tool = localizeTool(raw, 'es');
  return <ToolWorkspacePageView tool={tool} />;
}
