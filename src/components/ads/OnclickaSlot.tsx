'use client';

import { memo, useEffect, useMemo, useRef } from 'react';
import { siteConfig } from '@/lib/config';
import {
  ADSTERRA_BANNER_UNITS,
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

declare global {
  interface Window {
    atOptions?: {
      key: string;
      format: string;
      height: number;
      width: number;
      params: Record<string, unknown>;
    };
  }
}

let bannerQueue: Promise<void> = Promise.resolve();

function enqueueBannerTask(task: () => Promise<void>): void {
  bannerQueue = bannerQueue.then(task, task);
}

function buildAdFrameUrl(unit: AdDisplayFormatKey, slotId: string): string {
  return `/ad-frame?unit=${encodeURIComponent(unit)}&slot=${encodeURIComponent(slotId)}`;
}

function buildParserTimeBannerHtml(placement: AdPlacementKind, slotId: string): string {
  const unitsJson = JSON.stringify(ADSTERRA_BANNER_UNITS);
  const plJson = JSON.stringify(placement);
  const slotJson = JSON.stringify(slotId);

  const inlineScript = `(function(){try{var s=document.currentScript;if(!s)return;var host=s.parentElement;if(!host||host.getAttribute("data-zi-filled")==="1")return;var aside=host.closest("[data-ad-placement]");if(aside&&window.getComputedStyle(aside).display==="none")return;var pEl=aside&&aside.parentElement;if(pEl&&window.getComputedStyle(pEl).display==="none")return;var vw=document.documentElement.clientWidth||window.innerWidth||0;var rectW=aside?Math.floor(aside.getBoundingClientRect().width):0;var avail=rectW>0?Math.min(vw||rectW,rectW):vw;var units=${unitsJson};var pl=${plJson};var fmt=null;if(pl==="wide-horizontal"||pl==="leaderboard"){fmt=avail>=728?"728x90":avail>=468?"468x60":avail>=320?"320x50":null;}else if(pl==="compact"){fmt=avail>=468?"468x60":avail>=320?"320x50":null;}else if(pl==="in-content"){fmt=avail>=300?"300x250":null;}else if(pl==="sidebar-wide"||pl==="sidebar-narrow"){fmt=avail>=160?"160x600":null;}else if(pl==="sidebar-compact"){fmt=avail>=160?"160x300":null;}if(!fmt||!units[fmt])return;var u=units[fmt];host.setAttribute("data-zi-filled","1");host.setAttribute("data-ad-format",fmt);if(aside){aside.setAttribute("data-ad-format",fmt);aside.setAttribute("data-ad-key",u.key);}window.atOptions={key:u.key,format:"iframe",height:u.height,width:u.width,params:{}};document.write('<p class="zi-ad-label">Advertisement</p><div class="zi-ad-creative" data-zi-slot='+JSON.stringify(${slotJson})+' style="width:'+u.width+'px;max-width:100%;min-height:'+u.height+'px;margin:0 auto;overflow:hidden;display:flex;align-items:center;justify-content:center;"><scr'+'ipt data-cfasync="false" src="'+u.scriptUrl+'"></scr'+'ipt></div>');}catch(e){}})();`;

  return `<script>${inlineScript}</script>`;
}

/**
 * Direct top-level DOM Adsterra display banner slot for ZunifyImage.
 * Executes synchronously at parser-time on initial load (`window === window.top`)
 * and uses a sequential queue + `/ad-frame` fallback on SPA client navigation.
 */
export const OnclickaSlot = memo(function OnclickaSlot({
  placement,
  slotId,
  fullBleedMobile = false,
  className = '',
}: OnclickaSlotProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const enabled = siteConfig.ads.enabled;
  const testMode = siteConfig.ads.testMode;

  const parserHtml = useMemo(
    () => (!enabled || testMode ? '' : buildParserTimeBannerHtml(placement, slotId)),
    [enabled, testMode, placement, slotId]
  );

  useEffect(() => {
    if (!enabled || testMode || typeof window === 'undefined') return;
    const host = hostRef.current;
    if (!host) return;
    if (host.getAttribute('data-zi-filled') === '1') return;

    let cancelled = false;
    const aside = host.closest('[data-ad-placement]') as HTMLElement | null;
    if (aside && window.getComputedStyle(aside).display === 'none') return;
    const parentEl = aside?.parentElement;
    if (parentEl && window.getComputedStyle(parentEl).display === 'none') return;

    const vw = document.documentElement.clientWidth || window.innerWidth || 0;
    const rectW = aside ? Math.floor(aside.getBoundingClientRect().width) : 0;
    const avail = rectW > 0 ? Math.min(vw || rectW, rectW) : vw;

    const chosenFormat: AdDisplayFormatKey | null =
      avail > 0 ? selectAdFormatForWidth(placement, avail) : null;
    if (!chosenFormat) return;
    const unit = ADSTERRA_BANNER_UNITS[chosenFormat];

    host.setAttribute('data-zi-filled', '1');
    host.setAttribute('data-ad-format', chosenFormat);
    if (aside) {
      aside.setAttribute('data-ad-format', chosenFormat);
      aside.setAttribute('data-ad-key', unit.key);
    }

    enqueueBannerTask(
      () =>
        new Promise<void>((resolve) => {
          if (cancelled || !host.isConnected) {
            resolve();
            return;
          }

          host.innerHTML = '';
          const label = document.createElement('p');
          label.className = 'zi-ad-label';
          label.textContent = 'Advertisement';

          const creative = document.createElement('div');
          creative.className = 'zi-ad-creative';
          creative.style.width = `${unit.width}px`;
          creative.style.maxWidth = '100%';
          creative.style.minHeight = `${unit.height}px`;
          creative.style.margin = '0 auto';
          creative.style.overflow = 'hidden';
          creative.style.display = 'flex';
          creative.style.alignItems = 'center';
          creative.style.justifyContent = 'center';

          host.appendChild(label);
          host.appendChild(creative);

          window.atOptions = {
            key: unit.key,
            format: 'iframe',
            height: unit.height,
            width: unit.width,
            params: {},
          };

          const script = document.createElement('script');
          script.setAttribute('data-cfasync', 'false');
          script.src = unit.scriptUrl;

          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            window.setTimeout(() => {
              if (!cancelled && creative.isConnected && !creative.querySelector('iframe, img, a, ins')) {
                const iframe = document.createElement('iframe');
                iframe.title = `Advertisement ${unit.width}x${unit.height}`;
                iframe.src = buildAdFrameUrl(chosenFormat, slotId);
                iframe.width = String(unit.width);
                iframe.height = String(unit.height);
                iframe.loading = 'eager';
                iframe.scrolling = 'no';
                iframe.referrerPolicy = 'no-referrer-when-downgrade';
                iframe.style.width = `${unit.width}px`;
                iframe.style.height = `${unit.height}px`;
                iframe.style.border = '0';
                iframe.style.display = 'block';
                iframe.style.background = 'transparent';
                creative.appendChild(iframe);
              }
            }, 1800);
            window.setTimeout(resolve, 250);
          };

          script.onload = finish;
          script.onerror = finish;
          creative.appendChild(script);
          window.setTimeout(finish, 3500);
        })
    );

    return () => {
      cancelled = true;
    };
  }, [enabled, testMode, placement, slotId]);

  if (!enabled) return null;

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
      data-testid={`ad-slot-${slotId}`}
      data-ad-placement={placement}
      aria-label="Advertisement"
      className={`zi-ad-slot ${mobileBreakoutClass} max-w-none sm:max-w-full overflow-hidden ${isSidebar ? 'my-0' : 'my-5'} ${className}`.trim()}
    >
      {testMode ? (
        <div className="mx-auto flex h-[90px] max-w-[728px] items-center justify-center rounded-lg border border-dashed border-slate-400 bg-slate-100 text-xs font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300">
          Adsterra Test ({placement})
        </div>
      ) : (
        <div
          ref={hostRef}
          className="zi-ad-host w-full"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: parserHtml }}
        />
      )}
    </div>
  );
});

export const AdBannerSlot = OnclickaSlot;
