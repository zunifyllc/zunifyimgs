'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { siteConfig } from '@/lib/config';
import { readConsent, subscribeConsent } from '@/lib/consent';
import { ONCLICKA_PUBLISHER } from '@/lib/ads/units';
import {
  getReadyPublicAdSlotCount,
  subscribePublicAdSlots,
} from '@/lib/ads/runtimeStore';

/**
 * Loads the Onclicka AdManager script (publisher ID 475780) ONCE per public page
 * document strictly AFTER:
 * 1. Advertising is enabled (`NEXT_PUBLIC_ONCLICKA_ENABLED=true` or legacy switch),
 * 2. The visitor has explicitly accepted consent, AND
 * 3. Initial Onclicka `<div data-banner-id="...">` containers have measured and mounted.
 *
 * Also activates Onclicka's official in-stream Video Slider (spot 6156711), which is
 * natively configured inside publisher tag 475780 (verified against na.nawpush.com/tags/475780).
 *
 * Security boundary:
 * - Mounted ONLY on public editorial/directory pages.
 * - NEVER mounted on /tools/[slug], /es/tools/[slug], /sign-in, /sign-up, /forgot-password,
 *   /reset-password, /dashboard, /profile, /settings, /projects, /images, /favorites, /history,
 *   or their /es/* equivalents.
 * - Never injects duplicate manager scripts or timer reload loops.
 */
export function OnclickaManager() {
  const consent = useSyncExternalStore(
    (notify) => subscribeConsent(() => notify()),
    readConsent,
    () => 'unset' as const
  );

  const readySlots = useSyncExternalStore(
    subscribePublicAdSlots,
    getReadyPublicAdSlotCount,
    () => 0
  );

  const eligible = siteConfig.ads.enabled && !siteConfig.ads.testMode && consent === 'accepted';

  useEffect(() => {
    if (!eligible || readySlots === 0 || typeof document === 'undefined') {
      return;
    }

    // Never inject a second AdManager script into the same document
    const selector = `script[data-zunify-onclicka-manager="${ONCLICKA_PUBLISHER.publisherId}"]`;
    if (document.querySelector(selector)) {
      return;
    }

    // Wait one animation frame after slots commit so every [data-banner-id] container is in DOM
    let cancelled = false;
    const rafId = window.requestAnimationFrame(() => {
      if (cancelled || document.querySelector(selector)) {
        return;
      }

      const script = document.createElement('script');
      script.async = true;
      script.referrerPolicy = 'origin';
      script.src = ONCLICKA_PUBLISHER.adManagerScriptUrl;
      script.setAttribute('data-admpid', ONCLICKA_PUBLISHER.publisherId);
      script.setAttribute('data-zunify-onclicka-manager', ONCLICKA_PUBLISHER.publisherId);
      document.head.appendChild(script);
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [eligible, readySlots]);

  return null;
}
