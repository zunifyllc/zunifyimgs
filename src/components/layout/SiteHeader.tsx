'use client';

import { useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { Globe, Menu, Moon, Sun, X } from 'lucide-react';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { localePath, switchLocalePath, type Locale } from '@/lib/i18n/types';

const THEME_KEY = 'zunifyimage_theme_v1';
const THEME_EVENT = 'zunifyimage-theme-change';

function readTheme(): 'light' | 'dark' {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

function subscribeTheme(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(THEME_EVENT, onStoreChange);
  window.addEventListener('storage', onStoreChange);
  return () => {
    window.removeEventListener(THEME_EVENT, onStoreChange);
    window.removeEventListener('storage', onStoreChange);
  };
}

interface SiteHeaderProps {
  locale: Locale;
}

export function SiteHeader({ locale }: SiteHeaderProps) {
  const dict = getDictionary(locale);
  const pathname = usePathname() || localePath(locale, '/');
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => 'light' as const);
  const [menuOpen, setMenuOpen] = useState(false);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    if (next === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  };

  const alternateHref = switchLocalePath(pathname, dict.otherLocaleCode);
  const homeHref = localePath(locale, '/');
  const toolsHref = localePath(locale, '/tools');
  const guidesHref = localePath(locale, '/guides');

  const isToolsActive = pathname === toolsHref || pathname.startsWith(`${toolsHref}/`);
  const isGuidesActive = pathname === guidesHref || pathname.startsWith(`${guidesHref}/`);

  return (
    <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-sky-700 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        {dict.nav.skipToContent}
      </a>
      <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6">
        {/* Zone 1: Brand Wordmark */}
        <a
          href={homeHref}
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-lg font-bold tracking-tight text-slate-950 dark:text-white"
        >
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-md bg-sky-600 text-xs font-extrabold text-white dark:bg-sky-500 dark:text-slate-950"
          >
            Z
          </span>
          <span>ZunifyImage</span>
        </a>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label={locale === 'es' ? 'Navegación principal' : 'Primary navigation'}
          className="hidden items-center gap-6 text-sm font-medium md:flex"
        >
          <a
            href={toolsHref}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-sky-700 dark:hover:text-sky-400 ${
              isToolsActive
                ? 'text-sky-700 underline underline-offset-8 decoration-2 dark:text-sky-400'
                : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            {dict.nav.tools}
          </a>
          <a
            href={guidesHref}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-sky-700 dark:hover:text-sky-400 ${
              isGuidesActive
                ? 'text-sky-700 underline underline-offset-8 decoration-2 dark:text-sky-400'
                : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            {dict.nav.guides}
          </a>
        </nav>

        {/* Zone 3: Language Switcher & Theme Control */}
        <div className="flex shrink-0 items-center gap-2">
          <a
            href={alternateHref}
            hrefLang={dict.otherLocaleCode}
            aria-label={dict.nav.switchLanguage}
            className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800"
          >
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{dict.otherLocaleCode.toUpperCase()}</span>
          </a>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={dict.nav.switchTheme}
            aria-pressed={theme === 'dark'}
            className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{dict.nav.themeLight}</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{dict.nav.themeDark}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? dict.nav.closeMenu : dict.nav.openMenu}
            aria-expanded={menuOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-800 md:hidden dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Compact mobile navigation drawer */}
      {menuOpen && (
        <nav
          aria-label={locale === 'es' ? 'Navegación móvil' : 'Mobile navigation'}
          className="border-t border-slate-200 bg-white px-4 py-3 md:hidden dark:border-slate-800 dark:bg-slate-950"
        >
          <div className="flex flex-col gap-1">
            <a
              href={toolsHref}
              onClick={() => setMenuOpen(false)}
              className="rounded-md px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900"
            >
              {dict.nav.tools}
            </a>
            <a
              href={guidesHref}
              onClick={() => setMenuOpen(false)}
              className="rounded-md px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900"
            >
              {dict.nav.guides}
            </a>
          </div>
        </nav>
      )}
    </header>
  );
}
