'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { siteConfig, type AdFormatKey } from '@/lib/config';
import { readConsent, subscribeConsent } from '@/lib/consent';

export type AdPlacementKind = 'horizontal' | 'in-content' | 'sidebar' | 'native';

interface AdsterraSlotProps {
  placement: AdPlacementKind;
  slotId: string;
}

function subscribeViewport(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('resize', onStoreChange);
  return () => window.removeEventListener('resize', onStoreChange);
}

function readViewportWidth(): number {
  return typeof window === 'undefined' ? 0 : window.innerWidth;
}

/**
 * Selects exactly ONE fitting configured Adsterra format for the current viewport
 * BEFORE mounting any script, preventing hidden duplicate ad requests.
 */
function pickFittingFormat(placement: AdPlacementKind, viewportWidth: number): AdFormatKey | null {
  const { units } = siteConfig.adsterra;
  if (placement === 'horizontal') {
    if (viewportWidth >= 900 && units['728x90'].configured) return '728x90';
    if (viewportWidth >= 520 && units['468x60'].configured) return '468x60';
    if (units['320x50'].configured) return '320x50';
    return null;
  }
  if (placement === 'in-content') {
    return units['300x250'].configured ? '300x250' : null;
  }
  if (placement === 'sidebar') {
    if (viewportWidth < 1280) return null;
    if (units['160x600'].configured) return '160x600';
    if (units['160x300'].configured) return '160x300';
    return null;
  }
  if (placement === 'native') {
    return units.native.configured ? 'native' : null;
  }
  return null;
}

/**
 * Eligible public-page Adsterra slot.
 * - Never mounted on any /tools/[slug] or /es/tools/[slug] workspace.
 * - Renders nothing (no blank box, zero requests) before consent, after decline, or when unconfigured.
 * - Popunder, social bar, direct links, and unclassified scripts are strictly prohibited.
 */
export function AdsterraSlot({ placement, slotId }: AdsterraSlotProps) {
  const consent = useSyncExternalStore(
    (notify) => subscribeConsent(() => notify()),
    readConsent,
    () => 'unset' as const
  );
  const viewportWidth = useSyncExternalStore(subscribeViewport, readViewportWidth, () => 0);
  const chosenFormat =
    siteConfig.adsterra.enabled && consent === 'accepted' && viewportWidth > 0
      ? pickFittingFormat(placement, viewportWidth)
      : null;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mountedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!chosenFormat || consent !== 'accepted' || !siteConfig.adsterra.enabled) return;
    const host = siteConfig.adsterra.scriptHost;
    const unit = siteConfig.adsterra.units[chosenFormat];
    const container = containerRef.current;
    if (!host || !unit.configured || !unit.unitId || !container) return;

    // Deduplicate native slot across the document
    if (chosenFormat === 'native') {
      const existingNative = document.querySelector('[data-adsterra-native-mounted="true"]');
      if (existingNative && existingNative !== container) {
        return;
      }
      container.setAttribute('data-adsterra-native-mounted', 'true');
    }

    const mountSignature = `${chosenFormat}:${unit.unitId}`;
    if (mountedKeyRef.current === mountSignature) return;
    mountedKeyRef.current = mountSignature;

    container.innerHTML = '';

    if (chosenFormat === 'native') {
      const nativeAnchor = document.createElement('div');
      nativeAnchor.id = `container-${unit.unitId}`;
      const script = document.createElement('script');
      script.async = true;
      script.dataset.cfasync = 'false';
      script.src = `https://${host}/${unit.unitId}/invoke.js`;
      container.appendChild(nativeAnchor);
      container.appendChild(script);
    } else {
      const configScript = document.createElement('script');
      configScript.type = 'text/javascript';
      configScript.text = `atOptions = ${JSON.stringify({
        key: unit.unitId,
        format: 'iframe',
        height: unit.height,
        width: unit.width,
        params: {},
      })};`;
      const invokeScript = document.createElement('script');
      invokeScript.type = 'text/javascript';
      invokeScript.async = true;
      invokeScript.src = `https://${host}/${unit.unitId}/invoke.js`;
      container.appendChild(configScript);
      container.appendChild(invokeScript);
    }
  }, [chosenFormat, consent]);

  if (!siteConfig.adsterra.enabled || consent !== 'accepted' || !chosenFormat) {
    return null;
  }

  const unit = siteConfig.adsterra.units[chosenFormat];

  return (
    <div
      data-testid={`adsterra-slot-${slotId}`}
      data-ad-format={chosenFormat}
      aria-label="Advertisement"
      className="my-6 flex flex-col items-center justify-center"
    >
      <div
        ref={containerRef}
        style={
          unit.width > 0 && unit.height > 0
            ? { minWidth: `${unit.width}px`, minHeight: `${unit.height}px` }
            : undefined
        }
        className="flex items-center justify-center overflow-hidden"
      />
    </div>
  );
}
