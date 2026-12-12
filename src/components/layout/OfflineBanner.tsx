'use client';

import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { getPhase1Dictionary } from '@/lib/i18n/phase1Dictionary';
import type { Locale } from '@/lib/i18n/types';

interface OfflineBannerProps {
  locale: Locale;
}

export function OfflineBanner({ locale }: OfflineBannerProps) {
  const errDict = getPhase1Dictionary(locale).errors;
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const sync = () => {
      if (typeof navigator !== 'undefined') {
        setOffline(!navigator.onLine);
      }
    };
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="offline-banner"
      className="border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-100"
    >
      <div className="mx-auto flex max-w-6xl items-center gap-2">
        <WifiOff className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
        <p>
          <strong className="font-semibold">{errDict.offlineTitle}:</strong> {errDict.offlineBody}
        </p>
      </div>
    </div>
  );
}
