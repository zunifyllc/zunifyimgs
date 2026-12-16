'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { siteConfig } from '@/lib/config';
import {
  ADSTERRA_BANNER_UNITS,
  getDisplayFormatDimensions,
  selectAdFormatForWidth,
  type AdDisplayFormatKey,
  type AdPlacementKind,
} from '@/lib/ads/units';

export type { AdPlacementKind };

interface OnclickaSlotProps {
  placement: AdPlacementKind;
  slotId: string;
  isolated?: boolean;
  fullBleedMobile?: boolean;
  className?: string;
}

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function buildAdFrameUrl(unit: AdDisplayFormatKey, slotId: string): string {
  return `/ad-frame?unit=${encodeURIComponent(unit)}&slot=${encodeURIComponent(slotId)}`;
}

export function OnclickaSlot({
  placement,
  slotId,
  fullBleedMobile = false,
  className = '',
}: OnclickaSlotProps) {
  const measureRef = useRef<HTMLDivElement | null>(null);
  const [availableWidth, setAvailableWidth] = useState<number>(0);

  const enabled = siteConfig.ads.enabled;

  useIsomorphicLayoutEffect(() => {
    if (!enabled) return;
    const el = measureRef.current;
    if (!el) return;

    const updateWidth = () => {
      const next = Math.floor(el.getBoundingClientRect().width);
      setAvailableWidth((prev) => (prev === next ? prev : next));
    };

    updateWidth();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => updateWidth());
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, [enabled, placement, slotId]);

  if (!enabled) return null;

  const chosenFormat: AdDisplayFormatKey | null =
    availableWidth > 0 ? selectAdFormatForWidth(placement, availableWidth) : null;

  const unit = chosenFormat ? ADSTERRA_BANNER_UNITS[chosenFormat] : null;
  const dims = chosenFormat ? getDisplayFormatDimensions(chosenFormat) : null;
  const isSidebar =
    placement === 'sidebar-wide' ||
    placement === 'sidebar-narrow' ||
    placement === 'sidebar-compact';

  const mobileBreakoutClass =
    fullBleedMobile && !isSidebar
      ? '-mx-4 w-[calc(100%+2rem)] sm:mx-0 sm:w-full'
      : 'w-full';

  return (
    <div
      ref={measureRef}
      data-testid={`ad-slot-${slotId}`}
      data-ad-placement={placement}
      data-ad-format={chosenFormat ?? 'none'}
      data-ad-key={unit?.key ?? ''}
      aria-label="Advertisement"
      className={`${mobileBreakoutClass} max-w-none sm:max-w-full overflow-hidden ${isSidebar ? 'my-0' : 'my-5'} ${className}`.trim()}
    >
      {chosenFormat && unit && dims && (
        <div className="flex w-full justify-center">
          <iframe
            key={`${slotId}-${chosenFormat}`}
            title="Advertisement"
            src={buildAdFrameUrl(chosenFormat, slotId)}
            width={dims.width}
            height={dims.height}
            referrerPolicy="origin"
            loading="eager"
            scrolling="no"
            data-testid={`ad-frame-${slotId}`}
            data-ad-unit={chosenFormat}
            data-ad-key={unit.key}
            className="block shrink-0 border-0 bg-transparent"
            style={{ width: `${dims.width}px`, height: `${dims.height}px` }}
          />
        </div>
      )}
    </div>
  );
}

export const AdBannerSlot = OnclickaSlot;
