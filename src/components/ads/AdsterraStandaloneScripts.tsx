'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { siteConfig } from '@/lib/config';
import { readConsent, subscribeConsent } from '@/lib/consent';
import { ADSTERRA_STANDALONE_UNITS } from '@/lib/ads/units';

/**
 * Mounts the two supplied standalone publisher scripts (Standalone unit 1 and
 * Standalone unit 9) ONCE per eligible public page document after consent.
 *
 * Security boundary:
 * - Mounted ONLY on public pages (Homepage, Directory, Guides, About, Contact,
 *   Privacy, Terms, Cookie Preferences after consent).
 * - NEVER mounted on /tools/[slug], /es/tools/[slug], /sign-in, /sign-up,
 *   /forgot-password, /projects, /images, or /es/* equivalents.
 * - Does not re-inject on React rerenders or window resize.
 * - Adds zero custom window.open calls, synthetic clicks, or invisible overlays.
 */
export function AdsterraStandaloneScripts() {
  const consent = useSyncExternalStore(
    (notify) => subscribeConsent(() => notify()),
    readConsent,
    () => 'unset' as const
  );

  const eligible = siteConfig.adsterra.enabled && consent === 'accepted';

  useEffect(() => {
    if (!eligible || typeof document === 'undefined') return;

    for (const unit of ADSTERRA_STANDALONE_UNITS) {
      const selector = `script[data-zunify-standalone-unit="${unit.id}"]`;
      if (document.querySelector(selector)) {
        continue;
      }

      const script = document.createElement('script');
      script.src = unit.src;
      script.setAttribute('data-cfasync', unit.dataCfasync);
      script.setAttribute('data-zunify-standalone-unit', unit.id);
      script.setAttribute('data-zunify-unit-label', unit.label);
      document.body.appendChild(script);
    }
  }, [eligible]);

  return null;
}
