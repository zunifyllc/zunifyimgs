import type { ReactNode } from 'react';
import type { Locale } from '@/lib/i18n/types';
import { SiteHeader } from './SiteHeader';
import { OfflineBanner } from './OfflineBanner';
import { SiteFooter } from './SiteFooter';
import { siteConfig } from '@/lib/config';
import '@/app/globals.css';

interface RootShellProps {
  locale: Locale;
  children: ReactNode;
}

// Inline theme initializer prevents flash of unstyled light/dark mode before hydration.
// Stores only the non-personal theme preference ("light" | "dark").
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
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="icon" href="/favicon.ico" sizes="32x32" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        {siteConfig.ads.enabled && !siteConfig.ads.testMode && (
          <>
            <link rel="preconnect" href="https://js.wpadmngr.com" crossOrigin="anonymous" />
            <link rel="preconnect" href="https://na.nawpush.com" crossOrigin="anonymous" />
            <link rel="preconnect" href="https://js.onclckbnr.com" crossOrigin="anonymous" />
          </>
        )}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-[#F8FBFF] text-slate-900 antialiased selection:bg-[#0B5CFF]/15 dark:bg-[#070B14] dark:text-slate-100">
        <div className="prism-site flex min-h-screen flex-col">
          {/* Clean Ambient Zunify Glass Prism Refraction Orbs */}
          <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
            <div className="absolute -left-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-[#12B756]/[0.07] blur-[120px] dark:bg-[#12B756]/[0.11]" />
            <div className="absolute -right-28 -top-16 h-[32rem] w-[32rem] rounded-full bg-[#3B82F6]/[0.08] blur-[130px] dark:bg-[#3B82F6]/[0.14]" />
            <div className="absolute right-[14%] top-[45%] h-[24rem] w-[24rem] rounded-full bg-[#F43F5E]/[0.05] blur-[120px] dark:bg-[#F43F5E]/[0.09]" />
            <div className="absolute -bottom-28 left-[18%] h-[26rem] w-[26rem] rounded-full bg-[#FBBF24]/[0.06] blur-[120px] dark:bg-[#FBBF24]/[0.08]" />
          </div>
          <SiteHeader locale={locale} />
          <OfflineBanner locale={locale} />
          <main id="main-content" className="flex-1">
            {children}
          </main>
          <SiteFooter locale={locale} />
        </div>
      </body>
    </html>
  );
}
