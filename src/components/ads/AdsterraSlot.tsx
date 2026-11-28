'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { siteConfig } from '@/lib/config';
import { readConsent, subscribeConsent } from '@/lib/consent';
import {
  ADSTERRA_NATIVE_UNIT,
  getDisplayFormatDimensions,
  selectAdFormatForWidth,
  type AdDisplayFormatKey,
  type AdPlacementKind,
} from '@/lib/ads/units';

export type { AdPlacementKind };

interface AdsterraSlotProps {
  placement: AdPlacementKind;
  slotId: string;
  /**
   * When true (required on tool, editor, auth, projects, and image-library pages),
   * ALL formats — including Native — execute exclusively inside a sandboxed /ad-frame
   * without allow-same-origin so zero third-party scripts enter the parent document.
   */
  isolated?: boolean;
  className?: string;
}

const SANDBOX_ATTR = 'allow-scripts allow-popups allow-popups-to-escape-sandbox';

let activeNativeSlotOwner: string | null = null;

function claimNativeOwnership(slotId: string): boolean {
  if (activeNativeSlotOwner === null || activeNativeSlotOwner === slotId) {
    activeNativeSlotOwner = slotId;
    return true;
  }
  return false;
}

function releaseNativeOwnership(slotId: string): void {
  if (activeNativeSlotOwner === slotId) {
    activeNativeSlotOwner = null;
  }
}

/**
 * Consent-gated, width-aware Adsterra display slot.
 *
 * - Before consent acceptance (or when NEXT_PUBLIC_ADSTERRA_ENABLED !== 'true'):
 *   renders nothing and makes zero requests to ad hosts or /ad-frame.
 * - Measures the slot wrapper's ACTUAL available width via ResizeObserver so fixed
 *   banners never exceed container width, never CSS-scale down, and never cause overflow.
 * - Mounts only the single selected format; hidden responsive wrappers (width = 0)
 *   mount zero iframes and zero scripts.
 * - Each fixed-size banner renders in its own isolated /ad-frame sandboxed iframe
 *   (no allow-same-origin, referrerPolicy="no-referrer") with its own window.atOptions.
 * - Enforces at most ONE native placement per page document.
 */
export function AdsterraSlot({
  placement,
  slotId,
  isolated = false,
  className = '',
}: AdsterraSlotProps) {
  const consent = useSyncExternalStore(
    (notify) => subscribeConsent(() => notify()),
    readConsent,
    () => 'unset' as const
  );

  const measureRef = useRef<HTMLDivElement | null>(null);
  const inlineNativeRef = useRef<HTMLDivElement | null>(null);
  const [availableWidth, setAvailableWidth] = useState<number>(0);

  const eligible = siteConfig.adsterra.enabled && consent === 'accepted';

  useEffect(() => {
    if (!eligible) {
      return;
    }
    const el = measureRef.current;
    if (!el) return;

    const updateWidth = () => {
      const next = Math.floor(el.getBoundingClientRect().width);
      setAvailableWidth((prev) => (prev === next ? prev : next));
    };

    updateWidth();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => {
        updateWidth();
      });
      observer.observe(el);
      return () => {
        observer.disconnect();
      };
    }

    window.addEventListener('resize', updateWidth);
    return () => {
      window.removeEventListener('resize', updateWidth);
    };
  }, [eligible]);

  const rawFormat: AdDisplayFormatKey | null =
    eligible && availableWidth > 0
      ? selectAdFormatForWidth(placement, availableWidth)
      : null;

  // Enforce strict document-wide uniqueness for the single Native placement
  const nativePermitted =
    rawFormat === 'native' ? claimNativeOwnership(slotId) : true;
  const chosenFormat: AdDisplayFormatKey | null =
    rawFormat === 'native' && !nativePermitted ? null : rawFormat;

  useEffect(() => {
    return () => {
      releaseNativeOwnership(slotId);
    };
  }, [slotId]);

  // Inline Native script injection ONLY on public pages (!isolated)
  useEffect(() => {
    if (isolated || !eligible || chosenFormat !== 'native') {
      return;
    }
    const container = inlineNativeRef.current;
    if (!container) return;

    // Extra DOM-level guard: never create a duplicate native container ID
    const existing = document.getElementById(ADSTERRA_NATIVE_UNIT.containerId);
    if (existing && !container.contains(existing)) {
      return;
    }

    if (container.dataset.zunifyNativeMounted === 'true') {
      return;
    }

    container.dataset.zunifyNativeMounted = 'true';
    container.innerHTML = '';

    const script = document.createElement('script');
    script.async = true;
    script.setAttribute('fetchpriority', ADSTERRA_NATIVE_UNIT.fetchPriority);
    script.setAttribute('data-cfasync', ADSTERRA_NATIVE_UNIT.dataCfasync);
    script.src = ADSTERRA_NATIVE_UNIT.src;

    const nativeDiv = document.createElement('div');
    nativeDiv.id = ADSTERRA_NATIVE_UNIT.containerId;

    container.appendChild(script);
    container.appendChild(nativeDiv);

    return () => {
      container.innerHTML = '';
      delete container.dataset.zunifyNativeMounted;
    };
  }, [isolated, eligible, chosenFormat]);

  if (!eligible) {
    return null;
  }

  const dims = chosenFormat ? getDisplayFormatDimensions(chosenFormat) : null;
  const isSidebar = placement === 'sidebar-tall' || placement === 'sidebar-short';

  return (
    <div
      ref={measureRef}
      data-testid={`adsterra-slot-${slotId}`}
      data-ad-placement={placement}
      data-ad-format={chosenFormat ?? 'none'}
      data-ad-isolated={isolated ? 'true' : 'false'}
      aria-label="Advertisement"
      className={`w-full max-w-full overflow-hidden ${isSidebar ? 'my-0' : 'my-6'} ${className}`.trim()}
    >
      {chosenFormat && dims && (
        <div className="flex w-full justify-center">
          {chosenFormat === 'native' && !isolated ? (
            <div
              ref={inlineNativeRef}
              data-testid={`adsterra-native-inline-${slotId}`}
              className="w-full max-w-full overflow-x-hidden"
            />
          ) : chosenFormat === 'native' && isolated ? (
            <iframe
              key={`${slotId}-native-isolated`}
              title="Advertisement"
              src="/ad-frame?unit=native"
              sandbox={SANDBOX_ATTR}
              referrerPolicy="no-referrer"
              loading="lazy"
              data-testid={`adsterra-frame-${slotId}`}
              data-ad-unit="native"
              className="block w-full max-w-full border-0 bg-transparent"
              style={{ height: `${dims.height}px` }}
            />
          ) : (
            <iframe
              key={`${slotId}-${chosenFormat}`}
              title="Advertisement"
              src={`/ad-frame?unit=${chosenFormat}`}
              width={dims.width}
              height={dims.height}
              sandbox={SANDBOX_ATTR}
              referrerPolicy="no-referrer"
              loading="lazy"
              scrolling="no"
              data-testid={`adsterra-frame-${slotId}`}
              data-ad-unit={chosenFormat}
              className="block shrink-0 border-0 bg-transparent"
              style={{ width: `${dims.width}px`, height: `${dims.height}px` }}
            />
          )}
        </div>
      )}
    </div>
  );
}
