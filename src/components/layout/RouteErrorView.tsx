'use client';

import { AlertTriangle, Home, RefreshCw } from 'lucide-react';
import { getPhase1Dictionary } from '@/lib/i18n/phase1Dictionary';
import { localePath, type Locale } from '@/lib/i18n/types';

interface RouteErrorViewProps {
  locale: Locale;
  reset: () => void;
}

export function RouteErrorView({ locale, reset }: RouteErrorViewProps) {
  const errDict = getPhase1Dictionary(locale).errors;

  return (
    <section
      role="alert"
      data-testid="route-error-boundary"
      className="mx-auto flex max-w-xl flex-col items-center px-4 py-16 text-center space-y-4 sm:px-6"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </div>
      <h1 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl dark:text-white">
        {errDict.routeErrorTitle}
      </h1>
      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        {errDict.routeErrorBody}
      </p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>{errDict.tryAgain}</span>
        </button>
        <a
          href={localePath(locale, '/')}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <Home className="h-4 w-4" aria-hidden="true" />
          <span>{errDict.goHome}</span>
        </a>
      </div>
    </section>
  );
}
