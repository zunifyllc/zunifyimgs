'use client';

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { siteConfig } from '@/lib/config';
import { readConsent, subscribeConsent } from '@/lib/consent';
import {
  getDisplayFormatDimensions,
  ONCLICKA_BANNER_UNITS,
  selectAdFormatForWidth,
  type AdPlacementKind,
  type OnclickaBannerFormatKey,
} from '@/lib/ads/units';
import {
  getAssignedPublicAdFormat,
  registerPublicAdSlot,
  subscribePublicAdSlots,
  unregisterPublicAdSlot,
} from '@/lib/ads/runtimeStore';

export type { AdPlacementKind };

interface OnclickaSlotProps {
  placement: AdPlacementKind;
  slotId: string;
  /**
   * When true (required on tool, editor, sign-in, sign-up, dashboard, profile,
   * settings, projects, favorites, history, and media-library pages), the banner
   * executes strictly inside an isolated /ad-frame iframe so zero publisher scripts
   * can read passwords, cookies, account data, image bytes, private URLs, or editor state.
   */
  isolated?: boolean;
  /**
   * When true, breaks out of narrow 16px mobile container padding at 320px so
   * compact 300px banners fit without cropping or horizontal scrolling.
   */
  fullBleedMobile?: boolean;
  className?: string;
}

const SANDBOX_ATTR = 'allow-scripts allow-popups allow-popups-to-escape-sandbox';

function buildAdFrameUrl(
  unit: OnclickaBannerFormatKey,
  slotId: string,
  useCrossOriginHost: boolean
): string {
  const path = `/ad-frame?unit=${encodeURIComponent(unit)}&slot=${encodeURIComponent(slotId)}`;
  if (useCrossOriginHost && siteConfig.ads.adFrameOrigin) {
    return `${siteConfig.ads.adFrameOrigin}${path}`;
  }
  return path;
}

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/**
 * Consent-gated, width-aware Onclicka display slot.
 *
 * - Before consent acceptance (or when ads are disabled): renders nothing and makes zero requests.
 * - Measures actual column width via ResizeObserver; never crops a 300px creative or overflows at 320px.
 * - Public pages (!isolated): mounts the actual `<div data-banner-id="..." data-clickadilla-banner="...">`
 *   container directly in the page so `OnclickaManager` discovers it once on document load, with
 *   automatic deduplication so every mounted container holds a distinct banner ID.
 * - Private/workspace pages (isolated=true): embeds `/ad-frame?unit=...` in a strictly isolated iframe
 *   (cross-origin via NEXT_PUBLIC_AD_FRAME_ORIGIN if configured, otherwise opaque sandbox without
 *   allow-same-origin), keeping publisher scripts 100% out of the sensitive document.
 */
export function OnclickaSlot({
  placement,
  slotId,
  isolated = false,
  fullBleedMobile = false,
  className = '',
}: OnclickaSlotProps) {
  const consent = useSyncExternalStore(
    (notify) => subscribeConsent(() => notify()),
    readConsent,
    () => 'unset' as const
  );

  const publicAssignedFormat = useSyncExternalStore(
    subscribePublicAdSlots,
    () => getAssignedPublicAdFormat(slotId),
    () => null
  );

  const measureRef = useRef<HTMLDivElement | null>(null);
  const [availableWidth, setAvailableWidth] = useState<number>(0);

  const eligible = siteConfig.ads.enabled && consent === 'accepted';
  const testMode = siteConfig.ads.testMode;

  useIsomorphicLayoutEffect(() => {
    if (!eligible) {
      if (!isolated) {
        unregisterPublicAdSlot(slotId);
      }
      return;
    }

    const el = measureRef.current;
    if (!el) return;

    const updateWidth = () => {
      const next = Math.floor(el.getBoundingClientRect().width);
      setAvailableWidth((prev) => (prev === next ? prev : next));
      if (!isolated) {
        registerPublicAdSlot(slotId, placement, next);
      }
    };

    updateWidth();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => {
        updateWidth();
      });
      observer.observe(el);
      return () => {
        observer.disconnect();
        if (!isolated) {
          unregisterPublicAdSlot(slotId);
        }
      };
    }

    window.addEventListener('resize', updateWidth);
    return () => {
      window.removeEventListener('resize', updateWidth);
      if (!isolated) {
        unregisterPublicAdSlot(slotId);
      }
    };
  }, [eligible, isolated, placement, slotId]);

  if (!eligible) {
    return null;
  }

  const chosenFormat: OnclickaBannerFormatKey | null = isolated
    ? availableWidth > 0
      ? selectAdFormatForWidth(placement, availableWidth)
      : null
    : publicAssignedFormat;

  const unit = chosenFormat ? ONCLICKA_BANNER_UNITS[chosenFormat] : null;
  const dims = chosenFormat ? getDisplayFormatDimensions(chosenFormat) : null;
  const isSidebar = placement === 'sidebar-wide' || placement === 'sidebar-narrow';

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : null;
  const useDistinctAdFrameOrigin = Boolean(
    isolated &&
      siteConfig.ads.adFrameOrigin &&
      currentOrigin &&
      siteConfig.ads.adFrameOrigin !== currentOrigin
  );
  const applyOpaqueSandbox = isolated && !useDistinctAdFrameOrigin;

  // At 320px viewports, negative horizontal margin restores full 320px width for 300px compact slots
  const mobileBreakoutClass =
    fullBleedMobile && !isSidebar ? '-mx-4 w-[calc(100%+2rem)] sm:mx-0 sm:w-full' : 'w-full';

  return (
    <div
      ref={measureRef}
      data-testid={`onclicka-slot-${slotId}`}
      data-ad-placement={placement}
      data-ad-format={chosenFormat ?? 'none'}
      data-ad-banner-id={unit?.bannerId ?? ''}
      data-ad-isolated={isolated ? 'true' : 'false'}
      aria-label="Advertisement"
      className={`${mobileBreakoutClass} max-w-none sm:max-w-full overflow-hidden ${isSidebar ? 'my-0' : 'my-6'} ${className}`.trim()}
    >
      {chosenFormat && unit && dims && (
        <div className="flex w-full justify-center">
          {isolated ? (
            <iframe
              key={`${slotId}-${chosenFormat}`}
              title="Advertisement"
              src={buildAdFrameUrl(chosenFormat, slotId, useDistinctAdFrameOrigin)}
              width={dims.width}
              height={dims.height}
              sandbox={applyOpaqueSandbox ? SANDBOX_ATTR : undefined}
              referrerPolicy="origin"
              loading="eager"
              scrolling="no"
              data-testid={`onclicka-frame-${slotId}`}
              data-ad-unit={chosenFormat}
              data-ad-banner-id={unit.bannerId}
              className="block shrink-0 border-0 bg-transparent"
              style={{ width: `${dims.width}px`, height: `${dims.height}px` }}
            />
          ) : testMode ? (
            <div
              data-banner-id={unit.bannerId}
              data-clickadilla-banner={unit.bannerId}
              data-onclicka-test-ad="true"
              data-testid={`onclicka-banner-${slotId}`}
              className="flex shrink-0 flex-col items-center justify-center rounded border border-dashed border-slate-400 bg-slate-100 text-center text-xs text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300"
              style={{ width: `${dims.width}px`, height: `${dims.height}px` }}
            >
              <strong className="font-semibold">
                Onclicka Test {dims.width}×{dims.height}
              </strong>
              <span className="font-mono text-[11px] opacity-80">ID {unit.bannerId}</span>
            </div>
          ) : (
            <div
              data-banner-id={unit.bannerId}
              data-clickadilla-banner={unit.bannerId}
              data-testid={`onclicka-banner-${slotId}`}
              className="shrink-0 overflow-hidden"
              style={{ width: `${dims.width}px`, height: `${dims.height}px` }}
            />
          )}
        </div>
      )}
    </div>
  );
}
