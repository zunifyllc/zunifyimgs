'use client';

import { useSyncExternalStore } from 'react';
import { getDictionary } from '@/lib/i18n/dictionaries';
import type { Locale } from '@/lib/i18n/types';
import { readConsent, subscribeConsent, writeConsent } from '@/lib/consent';

interface CookiePreferencesClientProps {
  locale: Locale;
}

export function CookiePreferencesClient({ locale }: CookiePreferencesClientProps) {
  const dict = getDictionary(locale);
  const consent = useSyncExternalStore(
    (notify) => subscribeConsent(() => notify()),
    readConsent,
    () => 'unset' as const
  );

  const statusText =
    consent === 'accepted'
      ? dict.consent.statusAccepted
      : consent === 'declined'
        ? dict.consent.statusDeclined
        : dict.consent.statusUnset;

  return (
    <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <div>
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {dict.consent.currentStatusLabel}
        </p>
        <p
          data-testid="consent-status-value"
          className="mt-1 text-base font-semibold text-slate-950 dark:text-white"
        >
          {statusText}
        </p>
      </div>

      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {dict.consent.workspaceIsolationNote}
      </p>

      <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        {dict.consent.withdrawReloadNote}
      </p>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => writeConsent('accepted')}
          className="inline-flex h-10 items-center rounded-md bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
        >
          {dict.consent.accept}
        </button>
        <button
          type="button"
          onClick={() => writeConsent('declined', { reloadOnWithdraw: true })}
          className="inline-flex h-10 items-center rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          {dict.consent.decline}
        </button>
      </div>
    </div>
  );
}
