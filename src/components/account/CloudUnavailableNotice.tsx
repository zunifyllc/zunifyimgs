'use client';

import { AlertTriangle, ArrowRight } from 'lucide-react';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { localePath, type Locale } from '@/lib/i18n/types';

interface CloudUnavailableNoticeProps {
  locale: Locale;
  missingVariables?: string[];
  compact?: boolean;
}

export function CloudUnavailableNotice({
  locale,
  missingVariables = [],
  compact = false,
}: CloudUnavailableNoticeProps) {
  const dict = getDictionary(locale);
  const acc = dict.account;

  if (compact) {
    return (
      <div
        role="status"
        data-testid="cloud-unavailable-notice"
        className="rounded-lg border border-amber-300 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
      >
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">{acc.unavailableTitle}</p>
            <p className="leading-relaxed">{dict.workspace.editor.cloudUnavailableInline}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      data-testid="cloud-unavailable-notice"
      className="rounded-xl border border-amber-300 bg-amber-50/80 p-6 text-sm text-amber-950 space-y-4 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
        <div className="space-y-2">
          <h2 className="text-base font-bold">{acc.unavailableTitle}</h2>
          <p className="leading-relaxed text-amber-900 dark:text-amber-200">{acc.unavailableBody}</p>
          <p className="text-xs leading-relaxed text-amber-900/90 dark:text-amber-200/90">
            {acc.unavailableGuestHint}
          </p>
        </div>
      </div>

      {missingVariables.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-white/80 p-3 text-xs dark:border-amber-900 dark:bg-slate-950/60">
          <p className="font-semibold text-slate-800 dark:text-slate-200">{acc.missingEnvLabel}:</p>
          <p className="mt-1 font-mono text-slate-700 dark:text-slate-300">
            {missingVariables.join(', ')}
          </p>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <a
          href={localePath(locale, '/tools/image-editor')}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-sky-700 px-4 text-xs font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
        >
          <span>{acc.newProjectCta}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
        <a
          href={localePath(locale, '/tools')}
          className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          {dict.workspace.backToDirectory}
        </a>
      </div>
    </div>
  );
}
