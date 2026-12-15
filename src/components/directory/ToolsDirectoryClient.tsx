'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { localePath, type Locale } from '@/lib/i18n/types';
import { TOOL_CATEGORIES } from '@/lib/tools/registry';
import { searchTools } from '@/lib/tools/search';
import type { ToolCategory } from '@/lib/tools/types';

interface ToolsDirectoryClientProps {
  locale: Locale;
  compactLimit?: number;
  midSlot?: ReactNode;
}

export function ToolsDirectoryClient({
  locale,
  compactLimit,
  midSlot,
}: ToolsDirectoryClientProps) {
  const dict = getDictionary(locale);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ToolCategory | 'all'>('all');

  const results = useMemo(() => searchTools(locale, query, category), [locale, query, category]);
  const visible = compactLimit && !query.trim() && category === 'all'
    ? results.slice(0, compactLimit)
    : results;

  const hasActiveFilters = query.trim().length > 0 || category !== 'all';

  return (
    <div className="space-y-6">
      {/* Search + Category filter controls */}
      <div className="space-y-4">
        <div className="relative">
          <label htmlFor="tool-directory-search" className="sr-only">
            {dict.directory.searchLabel}
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="tool-directory-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={dict.directory.searchPlaceholder}
            className="h-12 w-full rounded-2xl border border-slate-200/75 bg-white/80 pl-11 pr-24 text-sm text-slate-800 shadow-[0_6px_22px_-12px_rgba(15,23,42,0.08)] backdrop-blur-xl placeholder:text-slate-400 focus:border-blue-400/60 focus:bg-white focus:ring-4 focus:ring-blue-500/10 focus:outline-none dark:border-white/10 dark:bg-slate-900/65 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-blue-400/60 dark:focus:bg-slate-900/90"
          />
          {query.trim().length > 0 && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2 top-1/2 inline-flex h-8 -translate-y-1/2 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{dict.directory.clearSearch}</span>
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label={dict.directory.heading}
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={category === 'all'}
            onClick={() => setCategory('all')}
            className={`inline-flex h-9 items-center whitespace-nowrap rounded-full px-4 text-xs font-semibold ${
              category === 'all'
                ? 'glass-prism-btn text-white'
                : 'border border-slate-200/70 bg-white/75 text-slate-600 backdrop-blur-md hover:border-blue-300/60 hover:bg-white hover:text-blue-600 dark:border-white/10 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:bg-slate-800/80'
            }`}
          >
            {dict.directory.allCategories}
          </button>
          {TOOL_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              onClick={() => setCategory(cat)}
              className={`inline-flex h-9 items-center whitespace-nowrap rounded-full px-4 text-xs font-semibold ${
                category === cat
                  ? 'glass-prism-btn text-white'
                  : 'border border-slate-200/70 bg-white/75 text-slate-600 backdrop-blur-md hover:border-blue-300/60 hover:bg-white hover:text-blue-600 dark:border-white/10 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:bg-slate-800/80'
              }`}
            >
              {dict.directory.categories[cat].label}
            </button>
          ))}
        </div>

        <p className="text-xs text-slate-600 tabular-nums dark:text-slate-400">
          {dict.directory.showingCount.replace('{count}', String(results.length))}
        </p>
      </div>

      {/* Results or Zero-Match State */}
      {visible.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {dict.directory.noMatchesTitle}
          </p>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            {dict.directory.noMatchesHint}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCategory('all');
              }}
              className="mt-4 inline-flex h-10 items-center rounded-md bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
            >
              {dict.directory.clearSearch}
            </button>
          )}
        </div>
      ) : midSlot && visible.length > 6 ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.slice(0, 6).map((tool) => (
              /* Native <a> forces full document navigation into clean isolated workspace */
              <a
                key={tool.slug}
                href={localePath(locale, `/tools/${tool.slug}`)}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200/65 bg-white/75 p-5 backdrop-blur-xl hover:border-blue-300/60 dark:border-white/10 dark:bg-slate-900/60 dark:hover:border-blue-400/50"
              >
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    <span>{dict.directory.categories[tool.category].label}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono">{tool.outputLabel}</span>
                  </p>
                  <h3 className="mt-1.5 text-base font-semibold text-slate-950 group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400">
                    {tool.name}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {tool.description}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-medium text-blue-600 dark:border-white/10 dark:text-blue-400">
                  <span>{dict.directory.openTool}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
                </div>
              </a>
            ))}
          </div>
          {midSlot}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.slice(6).map((tool) => (
              <a
                key={tool.slug}
                href={localePath(locale, `/tools/${tool.slug}`)}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200/65 bg-white/75 p-5 backdrop-blur-xl hover:border-blue-300/60 dark:border-white/10 dark:bg-slate-900/60 dark:hover:border-blue-400/50"
              >
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    <span>{dict.directory.categories[tool.category].label}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono">{tool.outputLabel}</span>
                  </p>
                  <h3 className="mt-1.5 text-base font-semibold text-slate-950 group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400">
                    {tool.name}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {tool.description}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-medium text-blue-600 dark:border-white/10 dark:text-blue-400">
                  <span>{dict.directory.openTool}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
                </div>
              </a>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((tool) => (
              /* Native <a> forces full document navigation into clean isolated workspace */
              <a
                key={tool.slug}
                href={localePath(locale, `/tools/${tool.slug}`)}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200/65 bg-white/75 p-5 backdrop-blur-xl hover:border-blue-300/60 dark:border-white/10 dark:bg-slate-900/60 dark:hover:border-blue-400/50"
              >
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    <span>{dict.directory.categories[tool.category].label}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono">{tool.outputLabel}</span>
                  </p>
                  <h3 className="mt-1.5 text-base font-semibold text-slate-950 group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400">
                    {tool.name}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {tool.description}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-medium text-blue-600 dark:border-white/10 dark:text-blue-400">
                  <span>{dict.directory.openTool}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
                </div>
              </a>
            ))}
          </div>
          {midSlot}
        </div>
      )}
    </div>
  );
}
