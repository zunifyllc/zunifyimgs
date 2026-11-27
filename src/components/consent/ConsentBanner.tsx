'use client';

import { useSyncExternalStore } from 'react';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { localePath, type Locale } from '@/lib/i18n/types';
import { readConsent, subscribeConsent, writeConsent } from '@/lib/consent';

interface ConsentBannerProps {
  locale: Locale;
}

/**
 * Mounted ONLY on public editorial / directory pages.
 * Never rendered inside /tools/[slug] or /es/tools/[slug] clean workspaces.
 */
export function ConsentBanner({ locale }: ConsentBannerProps) {
  const dict = getDictionary(locale);
  const consent = useSyncExternalStore(
    (notify) => subscribeConsent(() => notify()),
    readConsent,
    () => null
  );

  if (consent !== 'unset') {
    return null;
  }

  return (
    <aside
      aria-label={dict.consent.bannerTitle}
      data-testid="consent-banner"
      className="fixed inset-x-3 bottom-3 z-40 rounded-xl border border-slate-300 bg-white p-4 shadow-lg sm:inset-x-auto sm:right-4 sm:bottom-4 sm:max-w-md dark:border-slate-700 dark:bg-slate-900"
    >
      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
        {dict.consent.bannerTitle}
      </p>
      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        {dict.consent.bannerBody}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => writeConsent('accepted')}
          className="inline-flex h-9 items-center rounded-md bg-sky-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
        >
          {dict.consent.accept}
        </button>
        <button
          type="button"
          onClick={() => writeConsent('declined')}
          className="inline-flex h-9 items-center rounded-md border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          {dict.consent.decline}
        </button>
        <a
          href={localePath(locale, '/cookies')}
          className="ml-auto text-xs font-medium text-slate-600 underline underline-offset-4 hover:text-sky-700 dark:text-slate-400 dark:hover:text-sky-400"
        >
          {dict.consent.manage}
        </a>
      </div>
    </aside>
  );
}
