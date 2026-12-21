import type { ReactNode } from 'react';
import type { Locale } from '@/lib/i18n/types';
import { SiteHeader } from './SiteHeader';
import { OfflineBanner } from './OfflineBanner';
import { SiteFooter } from './SiteFooter';
import { siteConfig } from '@/lib/config';
import {
  ADSTERRA_GLOBAL_SCRIPTS,
  ONCLICKA_MAIN_INLINE_SCRIPT,
} from '@/lib/ads/units';
import '@/app/globals.css';

interface RootShellProps {
  locale: Locale;
  children: ReactNode;
}

const themeInitScript = `
(function(){
  try {
    var saved = localStorage.getItem('zunifyimage_theme_v1');
    if (saved === 'dark' || (!saved && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {}
})();
`;

export function RootShell({ locale, children }: RootShellProps) {
  const loadLiveAds = siteConfig.ads.enabled && !siteConfig.ads.testMode;

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="icon" href="/favicon.ico" sizes="32x32" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="alternate" type="application/rss+xml" title="ZunifyImage RSS Feed" href="/rss.xml" />
        {loadLiveAds && (
          <>
            <link rel="preconnect" href="https://js.wpadmngr.com" crossOrigin="anonymous" />
            <link rel="preconnect" href="https://bauval.org" crossOrigin="anonymous" />
            <link rel="preconnect" href="https://abscloud.org" crossOrigin="anonymous" />
            <link rel="preconnect" href="https://bid.onclckstr.com" crossOrigin="anonymous" />
            <script
              data-cfasync="false"
              dangerouslySetInnerHTML={{ __html: ONCLICKA_MAIN_INLINE_SCRIPT }}
            />
            <script
              data-cfasync="false"
              src={ADSTERRA_GLOBAL_SCRIPTS.popunderUrl}
            />
          </>
        )}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-[#FAFAFA] text-zinc-900 antialiased selection:bg-zinc-900/10 dark:bg-[#09090B] dark:text-zinc-100 dark:selection:bg-white/15">
        <div className="prism-site flex min-h-screen flex-col">
          {/* Clean Ambient Zunify Glass Prism Refraction Orbs */}
          <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
            <div className="absolute -left-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-emerald-500/[0.045] blur-[130px] dark:bg-emerald-400/[0.07]" />
            <div className="absolute -right-28 -top-16 h-[30rem] w-[30rem] rounded-full bg-zinc-400/[0.06] blur-[130px] dark:bg-zinc-500/[0.08]" />
            <div className="absolute -bottom-28 left-[25%] h-[26rem] w-[26rem] rounded-full bg-stone-400/[0.05] blur-[130px] dark:bg-emerald-500/[0.05]" />
          </div>
          <SiteHeader locale={locale} />
          <OfflineBanner locale={locale} />
          <main id="main-content" className="flex-1">
            {children}
          </main>
          <SiteFooter locale={locale} />
        </div>
        {loadLiveAds && (
          <script
            data-cfasync="false"
            src={ADSTERRA_GLOBAL_SCRIPTS.socialBarUrl}
          />
        )}
      </body>
    </html>
  );
}
