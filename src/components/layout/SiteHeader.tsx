'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import {
  ChevronDown,
  Clock,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings,
  Shield,
  Star,
  Sun,
  User,
  X,
} from 'lucide-react';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { getPhase1Dictionary } from '@/lib/i18n/phase1Dictionary';
import { localePath, switchLocalePath, type Locale } from '@/lib/i18n/types';
import { fetchCloudStatus, type CloudStatusResponse } from '@/lib/cloud/client';
import { authClient } from '@/lib/auth/client';
import { UserAvatar } from '@/components/account/UserAvatar';

const THEME_KEY = 'zunifyimage_theme_v1';
const THEME_EVENT = 'zunifyimage-theme-change';
const AUTH_EVENT = 'zunifyimage-auth-change';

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

const PROTECTED_PATH_SUFFIXES = [
  '/dashboard',
  '/profile',
  '/settings',
  '/settings/security',
  '/projects',
  '/images',
  '/favorites',
  '/history',
];

export function SiteHeader({ locale }: SiteHeaderProps) {
  const dict = getDictionary(locale);
  const p1 = getPhase1Dictionary(locale);
  const pathname = usePathname() || localePath(locale, '/');
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => 'light' as const);
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountDropdownOpen, setAccountDropdownOpen] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<CloudStatusResponse | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      void fetchCloudStatus()
        .then((res) => {
          if (active) setCloudStatus(res);
        })
        .catch(() => {
          if (active) setCloudStatus(null);
        });
    };
    refresh();
    window.addEventListener(AUTH_EVENT, refresh);
    return () => {
      active = false;
      window.removeEventListener(AUTH_EVENT, refresh);
    };
  }, [pathname]);

  useEffect(() => {
    if (!accountDropdownOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setAccountDropdownOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccountDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [accountDropdownOpen]);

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

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await authClient.signOut();
      window.dispatchEvent(new Event(AUTH_EVENT));
      setCloudStatus((prev) =>
        prev ? { ...prev, authenticated: false, user: null } : null
      );
      setMenuOpen(false);
      setAccountDropdownOpen(false);
      if (PROTECTED_PATH_SUFFIXES.some((suffix) => pathname.endsWith(suffix))) {
        window.location.assign(localePath(locale, '/'));
      }
    } catch {
      // ignore sign-out transport errors
    } finally {
      setSigningOut(false);
    }
  };

  const alternateHref = switchLocalePath(pathname, dict.otherLocaleCode);
  const homeHref = localePath(locale, '/');
  const toolsHref = localePath(locale, '/tools');
  const guidesHref = localePath(locale, '/guides');
  const dashboardHref = localePath(locale, '/dashboard');
  const projectsHref = localePath(locale, '/projects');
  const imagesHref = localePath(locale, '/images');
  const favoritesHref = localePath(locale, '/favorites');
  const historyHref = localePath(locale, '/history');
  const profileHref = localePath(locale, '/profile');
  const settingsHref = localePath(locale, '/settings');
  const securityHref = localePath(locale, '/settings/security');
  const signInHref = localePath(locale, '/sign-in');
  const signUpHref = localePath(locale, '/sign-up');

  const isToolsActive = pathname === toolsHref || pathname.startsWith(`${toolsHref}/`);
  const isGuidesActive = pathname === guidesHref || pathname.startsWith(`${guidesHref}/`);
  const isDashboardActive = pathname === dashboardHref;
  const isProjectsActive = pathname === projectsHref;
  const isImagesActive = pathname === imagesHref;
  const isSignedIn = Boolean(cloudStatus?.authenticated && cloudStatus.user);
  const user = cloudStatus?.user ?? null;
  const displayLabel =
    user?.displayName || user?.fullName || user?.name || user?.email.split('@')[0] || '';

  const accountLinks = [
    { href: dashboardHref, label: p1.nav.dashboard, icon: LayoutDashboard },
    { href: projectsHref, label: dict.nav.myProjects, icon: FolderOpen },
    { href: imagesHref, label: dict.nav.myImages, icon: ImageIcon },
    { href: favoritesHref, label: p1.nav.favorites, icon: Star },
    { href: historyHref, label: p1.nav.history, icon: Clock },
    { href: profileHref, label: p1.nav.profile, icon: User },
    { href: settingsHref, label: p1.nav.settings, icon: Settings },
    { href: securityHref, label: p1.nav.security, icon: Shield },
  ];

  return (
    <header className="glass-prism-header sticky top-0 z-40">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-zinc-900 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        {dict.nav.skipToContent}
      </a>
      <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-2 px-2.5 sm:gap-4 sm:px-6">
        {/* Zone 1: Brand Wordmark (compact at 320px for zero overflow) */}
        <a
          href={homeHref}
          className="flex min-w-0 shrink-0 items-center gap-1.5 whitespace-nowrap text-base font-bold tracking-tight text-slate-950 sm:gap-2.5 sm:text-lg dark:text-white"
        >
          <svg
            width="30"
            height="30"
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
            className="h-7 w-7 shrink-0 sm:h-8 sm:w-8"
          >
            <defs>
              <linearGradient id="zih-top" x1="6" y1="6" x2="58" y2="6" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#EA3323" />
                <stop offset="50%" stopColor="#6E45D8" />
                <stop offset="100%" stopColor="#166BF2" />
              </linearGradient>
              <linearGradient id="zih-right" x1="58" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#166BF2" />
                <stop offset="50%" stopColor="#9B38C8" />
                <stop offset="100%" stopColor="#EA3323" />
              </linearGradient>
              <linearGradient id="zih-bottom" x1="6" y1="58" x2="58" y2="58" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#12B756" />
                <stop offset="55%" stopColor="#F9C20B" />
                <stop offset="82%" stopColor="#F7941D" />
                <stop offset="100%" stopColor="#EA3323" />
              </linearGradient>
              <linearGradient id="zih-left" x1="6" y1="6" x2="6" y2="58" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#EA3323" />
                <stop offset="40%" stopColor="#F9C20B" />
                <stop offset="75%" stopColor="#65C435" />
                <stop offset="100%" stopColor="#12B756" />
              </linearGradient>
              <linearGradient id="zih-mtn" x1="8" y1="45" x2="56" y2="45" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#65C435" />
                <stop offset="28%" stopColor="#F9C20B" />
                <stop offset="56%" stopColor="#F26C22" />
                <stop offset="82%" stopColor="#EA3323" />
                <stop offset="100%" stopColor="#C82A7E" />
              </linearGradient>
              <linearGradient id="zih-sun" x1="37" y1="16" x2="49" y2="28" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#7B43D6" />
                <stop offset="100%" stopColor="#C83B68" />
              </linearGradient>
              <clipPath id="zih-clip">
                <rect x="6" y="6" width="52" height="52" rx="12" />
              </clipPath>
            </defs>
            <g clipPath="url(#zih-clip)">
              <circle cx="43" cy="21.5" r="5.6" fill="url(#zih-sun)" />
              <path d="M7 45 L21.5 30.5 Q24.5 27.5 27.5 30.5 L35.5 39 Q38 41.5 40.5 39 L43.5 36 Q46 33.5 48.5 36 L57 45.5" stroke="url(#zih-mtn)" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </g>
            <path d="M6 18 C6 11.37 11.37 6 18 6 H46 C52.63 6 58 11.37 58 18" stroke="url(#zih-top)" strokeWidth="4.6" strokeLinecap="round" />
            <path d="M58 18 V46 C58 52.63 52.63 58 46 58" stroke="url(#zih-right)" strokeWidth="4.6" strokeLinecap="round" />
            <path d="M46 58 H18 C11.37 58 6 52.63 6 46" stroke="url(#zih-bottom)" strokeWidth="4.6" strokeLinecap="round" />
            <path d="M6 46 V18" stroke="url(#zih-left)" strokeWidth="4.6" strokeLinecap="round" />
          </svg>
          <span className="font-extrabold tracking-tight text-[#2D343C] dark:text-white">
            <span className="bg-gradient-to-r from-[#12B756] via-[#EA3323] to-[#0B5CFF] bg-clip-text text-transparent">Zunify</span> Img
          </span>
        </a>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label={locale === 'es' ? 'Navegación principal' : 'Primary navigation'}
          className="hidden items-center gap-5 text-sm font-medium md:flex"
        >
          <a
            href={toolsHref}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950 dark:hover:text-white ${
              isToolsActive
                ? 'text-zinc-950 font-semibold underline underline-offset-8 decoration-2 decoration-zinc-900 dark:text-white dark:decoration-zinc-100'
                : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            {dict.nav.tools}
          </a>
          <a
            href={guidesHref}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950 dark:hover:text-white ${
              isGuidesActive
                ? 'text-zinc-950 font-semibold underline underline-offset-8 decoration-2 decoration-zinc-900 dark:text-white dark:decoration-zinc-100'
                : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            {dict.nav.guides}
          </a>
          {isSignedIn && (
            <>
              <a
                href={dashboardHref}
                data-testid="nav-dashboard"
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950 dark:hover:text-white ${
                  isDashboardActive
                    ? 'text-zinc-950 font-semibold underline underline-offset-8 decoration-2 decoration-zinc-900 dark:text-white dark:decoration-zinc-100'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{p1.nav.dashboard}</span>
              </a>
              <a
                href={projectsHref}
                data-testid="nav-my-projects"
                className={`hidden lg:inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950 dark:hover:text-white ${
                  isProjectsActive
                    ? 'text-zinc-950 font-semibold underline underline-offset-8 decoration-2 decoration-zinc-900 dark:text-white dark:decoration-zinc-100'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{dict.nav.myProjects}</span>
              </a>
              <a
                href={imagesHref}
                data-testid="nav-my-images"
                className={`hidden xl:inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950 dark:hover:text-white ${
                  isImagesActive
                    ? 'text-zinc-950 font-semibold underline underline-offset-8 decoration-2 decoration-zinc-900 dark:text-white dark:decoration-zinc-100'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{dict.nav.myImages}</span>
              </a>
            </>
          )}
        </nav>

        {/* Zone 3: Account Controls, Language Switcher & Theme Control */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {isSignedIn && user ? (
            <div ref={dropdownRef} className="relative hidden md:block">
              <button
                type="button"
                onClick={() => setAccountDropdownOpen((prev) => !prev)}
                aria-expanded={accountDropdownOpen}
                aria-haspopup="menu"
                aria-label={p1.nav.accountMenu}
                data-testid="nav-account-menu"
                className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-700"
              >
                <UserAvatar
                  name={displayLabel}
                  email={user.email}
                  avatarUrl={user.avatarUrl}
                  size="sm"
                />
                <span className="max-w-[110px] truncate">{displayLabel}</span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              </button>

              {accountDropdownOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-50 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="border-b border-slate-200 px-3 py-2 dark:border-slate-800">
                    <p className="truncate text-xs font-bold text-slate-950 dark:text-white">
                      {displayLabel}
                    </p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {user.email}
                    </p>
                  </div>
                  <div className="py-1">
                    {accountLinks.map((item) => {
                      const Icon = item.icon;
                      return (
                        <a
                          key={item.href}
                          href={item.href}
                          role="menuitem"
                          onClick={() => setAccountDropdownOpen(false)}
                          className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <Icon className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                          <span>{item.label}</span>
                        </a>
                      );
                    })}
                  </div>
                  <div className="border-t border-slate-200 pt-1 dark:border-slate-800">
                    <button
                      type="button"
                      role="menuitem"
                      disabled={signingOut}
                      onClick={() => void handleSignOut()}
                      data-testid="nav-sign-out"
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60 dark:text-rose-300 dark:hover:bg-rose-950/40"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{dict.nav.signOut}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="hidden md:flex items-center gap-2">
              <a
                href={signInHref}
                data-testid="nav-sign-in"
                className="inline-flex h-10 items-center whitespace-nowrap rounded-md border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-700"
              >
                {dict.nav.signIn}
              </a>
              <a
                href={signUpHref}
                data-testid="nav-sign-up"
                className="inline-flex h-10 items-center whitespace-nowrap rounded-md bg-zinc-900 px-3 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-slate-950 dark:hover:bg-sky-400"
              >
                {dict.nav.createAccount}
              </a>
            </div>
          )}

          <a
            href={alternateHref}
            hrefLang={dict.otherLocaleCode}
            aria-label={dict.nav.switchLanguage}
            className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-slate-50 px-2 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-100 sm:h-10 sm:gap-1.5 sm:px-3 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800"
          >
            <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{dict.otherLocaleCode.toUpperCase()}</span>
          </a>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={dict.nav.switchTheme}
            aria-pressed={theme === 'dark'}
            className="inline-flex h-9 w-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-100 sm:h-10 sm:w-auto sm:px-3 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden lg:inline">{dict.nav.themeLight}</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden lg:inline">{dict.nav.themeDark}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? dict.nav.closeMenu : dict.nav.openMenu}
            aria-expanded={menuOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-800 md:hidden dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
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
            <div className="my-1.5 border-t border-slate-200 dark:border-slate-800" />
            {isSignedIn && user ? (
              <>
                <div className="flex items-center gap-2.5 px-3 py-2">
                  <UserAvatar
                    name={displayLabel}
                    email={user.email}
                    avatarUrl={user.avatarUrl}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-950 dark:text-white">
                      {displayLabel}
                    </p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {user.email}
                    </p>
                  </div>
                </div>
                {accountLinks.map((item) => {
                  const Icon = item.icon;
                  return (
                    <a
                      key={item.href}
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900"
                    >
                      <Icon className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                      <span>{item.label}</span>
                    </a>
                  );
                })}
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  disabled={signingOut}
                  className="mt-1 inline-flex items-center gap-2 rounded-md px-3 py-2.5 text-left text-sm font-medium text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>{dict.nav.signOut}</span>
                </button>
              </>
            ) : (
              <div className="flex flex-col gap-2 pt-1">
                <a
                  href={signInHref}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-md border border-slate-200 px-3 py-2.5 text-center text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-900"
                >
                  {dict.nav.signIn}
                </a>
                <a
                  href={signUpHref}
                  onClick={() => setMenuOpen(false)}
                  className="glass-prism-btn rounded-full px-4 py-2.5 text-center text-sm font-semibold text-white"
                >
                  {dict.nav.createAccount}
                </a>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
