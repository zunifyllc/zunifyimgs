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
            <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-[#12B756]/12 blur-3xl dark:bg-[#12B756]/16" />
            <div className="absolute right-[-6rem] top-10 h-96 w-96 rounded-full bg-[#0B5CFF]/12 blur-3xl dark:bg-[#0B5CFF]/18" />
            <div className="absolute right-[18%] top-[46%] h-72 w-72 rounded-full bg-[#EA3323]/8 blur-3xl dark:bg-[#EA3323]/12" />
            <div className="absolute bottom-[-5rem] left-[22%] h-80 w-80 rounded-full bg-[#F9C20B]/10 blur-3xl dark:bg-[#F9C20B]/10" />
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
