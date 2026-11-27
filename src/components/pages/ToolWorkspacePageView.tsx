import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { localePath } from '@/lib/i18n/types';
import { getRelatedTools } from '@/lib/tools/registry';
import type { LocalizedToolView } from '@/lib/tools/types';
import { buildToolJsonLd } from '@/lib/seo';
import { ImageWorkspace } from '@/components/workspace/ImageWorkspace';

interface ToolWorkspacePageViewProps {
  tool: LocalizedToolView;
}

/**
 * Clean, isolated workspace page.
 * Strictly NEVER renders AdsterraSlot, ConsentBanner, or any third-party script/frame.
 */
export function ToolWorkspacePageView({ tool }: ToolWorkspacePageViewProps) {
  const dict = getDictionary(tool.locale);
  const related = getRelatedTools(tool.slug, tool.locale, 4);
  const jsonLd = buildToolJsonLd({
    locale: tool.locale,
    slug: tool.slug,
    name: tool.name,
    description: tool.description,
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6" data-clean-workspace="true">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Breadcrumb & title */}
      <div className="mb-6 space-y-2">
        <a
          href={localePath(tool.locale, '/tools')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-sky-700 dark:text-slate-400 dark:hover:text-sky-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{dict.workspace.backToDirectory}</span>
        </a>

        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
            {tool.name}
          </h1>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>{dict.workspace.cleanDocumentNotice}</span>
          </p>
        </div>
        <p className="max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {tool.description}
        </p>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          <strong className="font-semibold text-slate-800 dark:text-slate-200">
            {tool.locale === 'es' ? 'Formatos aceptados:' : 'Accepted inputs:'}
          </strong>{' '}
          <span className="font-mono">{tool.acceptedInputs.map((f) => f.toUpperCase()).join(', ')}</span>
          <span aria-hidden="true"> · </span>
          <strong className="font-semibold text-slate-800 dark:text-slate-200">
            {tool.locale === 'es' ? 'Salida:' : 'Output:'}
          </strong>{' '}
          <span className="font-mono">{tool.outputLabel}</span>
        </p>
      </div>

      {/* Interactive local workspace */}
      <ImageWorkspace tool={tool} />

      {/* Format-specific instructions, example, and limitations (rendered in raw SSR HTML) */}
      <section className="mt-12 grid gap-6 border-t border-slate-200 pt-10 md:grid-cols-3 dark:border-slate-800">
        <div>
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
            {dict.workspace.instructionsHeading}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {tool.instructions}
          </p>
        </div>
        <div>
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
            {dict.workspace.exampleHeading}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {tool.example}
          </p>
        </div>
        <div>
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
            {dict.workspace.limitationsHeading}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {tool.limitations}
          </p>
        </div>
      </section>

      {/* Related tools */}
      {related.length > 0 && (
        <section className="mt-10 border-t border-slate-200 pt-8 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-950 dark:text-white">
            {dict.workspace.relatedToolsHeading}
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <a
                key={item.slug}
                href={localePath(tool.locale, `/tools/${item.slug}`)}
                className="group flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 hover:border-sky-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-sky-400"
              >
                <span className="truncate">{item.name}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-sky-700 dark:text-sky-400" aria-hidden="true" />
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
