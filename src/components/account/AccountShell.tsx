'use client';

import type { ReactNode } from 'react';
import {
  Clock,
  FolderOpen,
  Image as ImageIcon,
  LayoutDashboard,
  Lock,
  LogOut,
  Settings,
  Shield,
  Star,
  User,
} from 'lucide-react';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { getPhase1Dictionary } from '@/lib/i18n/phase1Dictionary';
import { localePath, type Locale } from '@/lib/i18n/types';
import type { CloudStatusResponse } from '@/lib/cloud/client';
import { authClient } from '@/lib/auth/client';
import { CloudUnavailableNotice } from './CloudUnavailableNotice';
import { UserAvatar } from './UserAvatar';
import { OnclickaSlot } from '@/components/ads/OnclickaSlot';
import { NativeAdSlot } from '@/components/ads/NativeAdSlot';

export type AccountSectionId =
  | 'dashboard'
  | 'projects'
  | 'images'
  | 'favorites'
  | 'history'
  | 'profile'
  | 'settings'
  | 'security';

interface AccountShellProps {
  locale: Locale;
  activeSection: AccountSectionId;
  title: string;
  subtitle?: string;
  headerActions?: ReactNode;
  status: CloudStatusResponse | null;
  loading?: boolean;
  sessionExpired?: boolean;
  children: ReactNode;
}

export function AccountShell({
  locale,
  activeSection,
  title,
  subtitle,
  headerActions,
  status,
  loading = false,
  sessionExpired = false,
  children,
}: AccountShellProps) {
  const dict = getDictionary(locale);
  const p1 = getPhase1Dictionary(locale);

  const navItems: Array<{
    id: AccountSectionId;
    label: string;
    href: string;
    icon: typeof LayoutDashboard;
  }> = [
    { id: 'dashboard', label: p1.nav.dashboard, href: localePath(locale, '/dashboard'), icon: LayoutDashboard },
    { id: 'projects', label: dict.nav.myProjects, href: localePath(locale, '/projects'), icon: FolderOpen },
    { id: 'images', label: dict.nav.myImages, href: localePath(locale, '/images'), icon: ImageIcon },
    { id: 'favorites', label: p1.nav.favorites, href: localePath(locale, '/favorites'), icon: Star },
    { id: 'history', label: p1.nav.history, href: localePath(locale, '/history'), icon: Clock },
    { id: 'profile', label: p1.nav.profile, href: localePath(locale, '/profile'), icon: User },
    { id: 'settings', label: p1.nav.settings, href: localePath(locale, '/settings'), icon: Settings },
    { id: 'security', label: p1.nav.security, href: localePath(locale, '/settings/security'), icon: Shield },
  ];

  const handleSignOut = async () => {
    try {
      await authClient.signOut();
      window.dispatchEvent(new Event('zunifyimage-auth-change'));
      window.location.assign(localePath(locale, '/'));
    } catch {
      window.location.assign(localePath(locale, '/sign-in'));
    }
  };

  const signInHref = localePath(locale, '/sign-in');
  const signUpHref = localePath(locale, '/sign-up');

  if (loading && !status) {
    return (
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="h-8 w-48 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      </section>
    );
  }

  if (status && (!status.services.database || !status.services.auth)) {
    return (
      <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <CloudUnavailableNotice
          locale={locale}
          missingVariables={status.services.missingVariables}
        />
      </section>
    );
  }

  if (sessionExpired) {
    return (
      <section className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div
          data-testid="account-session-expired"
          className="rounded-xl border border-amber-300 bg-amber-50 p-6 text-center space-y-4 dark:border-amber-800 dark:bg-amber-950/30"
        >
          <Lock className="mx-auto h-9 w-9 text-amber-700 dark:text-amber-400" aria-hidden="true" />
          <h1 className="text-xl font-bold text-slate-950 dark:text-white">
            {p1.errors.sessionExpiredTitle}
          </h1>
          <p className="text-sm text-slate-700 dark:text-slate-300">
            {p1.errors.sessionExpiredBody}
          </p>
          <a
            href={signInHref}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-sky-700 px-5 text-sm font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950"
          >
            {p1.errors.signInAgain}
          </a>
        </div>
      </section>
    );
  }

  if (status && !status.authenticated) {
    return (
      <section className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div
          data-testid="account-auth-required"
          className="rounded-xl border border-slate-200 bg-white p-6 text-center space-y-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <Lock className="mx-auto h-9 w-9 text-sky-700 dark:text-sky-400" aria-hidden="true" />
          <h1 className="text-xl font-bold text-slate-950 dark:text-white">
            {dict.account.signInRequiredTitle}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {dict.account.signInRequiredBody}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <a
              href={signInHref}
              className="inline-flex h-10 items-center rounded-lg bg-sky-700 px-5 text-sm font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950"
            >
              {dict.nav.signIn}
            </a>
            <a
              href={signUpHref}
              className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {dict.nav.createAccount}
            </a>
          </div>
        </div>
      </section>
    );
  }

  const user = status?.user;

  return (
    <section
      data-testid={`account-shell-${activeSection}`}
      className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8"
    >
      {/* Isolated display banner above private account workspace (zero publisher scripts in parent doc) */}
      <OnclickaSlot
        placement="leaderboard"
        slotId={`account-${activeSection}-top`}
        isolated
        fullBleedMobile
        className="mt-0 mb-5"
      />
      {/* Mobile Horizontal Scrollable Account Navigation */}
      <nav
        aria-label={p1.nav.accountMenu}
        className="mb-5 flex gap-1.5 overflow-x-auto pb-1 lg:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <a
              key={item.id}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'border-sky-700 bg-sky-700 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">{item.label}</span>
            </a>
          );
        })}
      </nav>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Desktop Account Sidebar */}
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            {user && (
              <div className="flex items-center gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                <UserAvatar
                  name={user.displayName || user.fullName || user.name}
                  email={user.email}
                  avatarUrl={user.avatarUrl}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-950 dark:text-white">
                    {user.displayName || user.fullName || user.name || user.email.split('@')[0]}
                  </p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {user.email}
                  </p>
                </div>
              </div>
            )}

            <nav aria-label={p1.nav.accountMenu} className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <a
                    key={item.id}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-sky-50 font-semibold text-sky-800 dark:bg-sky-950/50 dark:text-sky-300'
                        : 'text-slate-700 hover:bg-slate-50 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </a>
                );
              })}
            </nav>

            <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40"
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{dict.nav.signOut}</span>
              </button>
            </div>
          </div>

          <div className="mt-6 space-y-6">
            <OnclickaSlot
              placement="sidebar-compact"
              slotId={`account-${activeSection}-sidebar-compact`}
            />
            <OnclickaSlot
              placement="sidebar-narrow"
              slotId={`account-${activeSection}-sidebar`}
            />
          </div>
        </aside>

        {/* Main Content Column */}
        <div className="min-w-0 space-y-6 lg:col-span-9">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div className="min-w-0 flex-1 space-y-1">
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                {title}
              </h1>
              {subtitle && (
                <p className="text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>
              )}
            </div>
            {headerActions && <div className="flex flex-wrap items-center gap-2">{headerActions}</div>}
          </div>

          {children}

          <NativeAdSlot slotId={`account-${activeSection}-native`} />
          <OnclickaSlot
            placement="compact"
            slotId={`account-${activeSection}-bottom`}
            fullBleedMobile
          />
        </div>
      </div>
    </section>
  );
}
