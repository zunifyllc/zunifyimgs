'use client';

import { useEffect, useRef } from 'react';
import { siteConfig } from '@/lib/config';
import { ADSTERRA_NATIVE_BANNER } from '@/lib/ads/units';

interface NativeAdSlotProps {
  slotId?: string;
  className?: string;
}

export function NativeAdSlot({
  slotId = 'native',
  className = '',
}: NativeAdSlotProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const enabled = siteConfig.ads.enabled;
  const testMode = siteConfig.ads.testMode;

  useEffect(() => {
    if (!enabled || testMode || typeof document === 'undefined') return;
    const host = hostRef.current;
    if (!host) return;
    if (document.querySelector('script[data-adsterra-native="true"]')) return;

    const script = document.createElement('script');
    script.async = true;
    script.setAttribute('fetchpriority', 'high');
    script.setAttribute('data-cfasync', 'false');
    script.setAttribute('data-adsterra-native', 'true');
    script.src = ADSTERRA_NATIVE_BANNER.scriptUrl;
    host.appendChild(script);
  }, [enabled, testMode]);

  if (!enabled) return null;

  return (
    <div
      ref={hostRef}
      data-testid={`ad-native-${slotId}`}
      aria-label="Advertisement"
      className={`my-6 w-full overflow-hidden rounded-2xl border border-zinc-200/70 bg-white/60 p-3 backdrop-blur-md dark:border-white/10 dark:bg-zinc-900/50 ${className}`.trim()}
    >
      {testMode ? (
        <div className="flex min-h-[120px] items-center justify-center rounded-xl border border-dashed border-slate-400 bg-slate-100 text-xs font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300">
          Adsterra Native Banner ({ADSTERRA_NATIVE_BANNER.containerId})
        </div>
      ) : (
        <div id={ADSTERRA_NATIVE_BANNER.containerId} className="w-full" />
      )}
    </div>
  );
}
