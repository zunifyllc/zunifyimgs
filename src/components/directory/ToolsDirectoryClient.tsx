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
            className="h-12 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-24 text-sm text-slate-900 placeholder:text-slate-500 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-sky-400"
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
            className={`inline-flex h-9 items-center whitespace-nowrap rounded-md px-3 text-xs font-semibold transition-colors ${
              category === 'all'
                ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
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
              className={`inline-flex h-9 items-center whitespace-nowrap rounded-md px-3 text-xs font-semibold transition-colors ${
                category === cat
                  ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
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
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-sky-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-400"
              >
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    <span>{dict.directory.categories[tool.category].label}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono">{tool.outputLabel}</span>
                  </p>
                  <h3 className="mt-1.5 text-base font-semibold text-slate-950 group-hover:text-sky-700 dark:text-white dark:group-hover:text-sky-400">
                    {tool.name}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {tool.description}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-medium text-sky-700 dark:border-slate-800 dark:text-sky-400">
                  <span>{dict.directory.openTool}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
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
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-sky-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-400"
              >
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    <span>{dict.directory.categories[tool.category].label}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono">{tool.outputLabel}</span>
                  </p>
                  <h3 className="mt-1.5 text-base font-semibold text-slate-950 group-hover:text-sky-700 dark:text-white dark:group-hover:text-sky-400">
                    {tool.name}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {tool.description}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-medium text-sky-700 dark:border-slate-800 dark:text-sky-400">
                  <span>{dict.directory.openTool}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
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
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-sky-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-400"
              >
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    <span>{dict.directory.categories[tool.category].label}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono">{tool.outputLabel}</span>
                  </p>
                  <h3 className="mt-1.5 text-base font-semibold text-slate-950 group-hover:text-sky-700 dark:text-white dark:group-hover:text-sky-400">
                    {tool.name}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {tool.description}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-medium text-sky-700 dark:border-slate-800 dark:text-sky-400">
                  <span>{dict.directory.openTool}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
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
