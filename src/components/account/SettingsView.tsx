'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, Cookie, Shield, User } from 'lucide-react';
import { getPhase1Dictionary } from '@/lib/i18n/phase1Dictionary';
import { localePath, type Locale } from '@/lib/i18n/types';
import { fetchCloudStatus, type CloudStatusResponse } from '@/lib/cloud/client';
import { AccountShell } from './AccountShell';

interface SettingsViewProps {
  locale: Locale;
}

export function SettingsView({ locale }: SettingsViewProps) {
  const s = getPhase1Dictionary(locale).settings;
  const [status, setStatus] = useState<CloudStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void fetchCloudStatus()
      .then(setStatus)
      .catch(() => setStatus(null))
      .finally(() => setLoading(false));
  }, []);

  const cards = [
    {
      title: s.profileCardTitle,
      body: s.profileCardBody,
      cta: s.openProfile,
      href: localePath(locale, '/profile'),
      icon: User,
      testId: 'settings-open-profile',
    },
    {
      title: s.securityCardTitle,
      body: s.securityCardBody,
      cta: s.openSecurity,
      href: localePath(locale, '/settings/security'),
      icon: Shield,
      testId: 'settings-open-security',
    },
    {
      title: s.privacyCardTitle,
      body: s.privacyCardBody,
      cta: s.openCookies,
      href: localePath(locale, '/cookies'),
      icon: Cookie,
      testId: 'settings-open-cookies',
    },
  ];

  return (
    <AccountShell
      locale={locale}
      activeSection="settings"
      title={s.pageTitle}
      subtitle={s.subtitle}
      status={status}
      loading={loading}
    >
      <div className="grid gap-4 md:grid-cols-2">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <a
              key={card.href}
              href={card.href}
              data-testid={card.testId}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-sky-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-400"
            >
              <div className="space-y-2">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-400">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="text-base font-bold text-slate-950 dark:text-white">
                  {card.title}
                </h2>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {card.body}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-400">
                <span>{card.cta}</span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </div>
            </a>
          );
        })}
      </div>
    </AccountShell>
  );
}
