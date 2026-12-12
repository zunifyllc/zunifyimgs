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
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased dark:bg-slate-950 dark:text-slate-100">
        <div className="flex min-h-screen flex-col">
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
