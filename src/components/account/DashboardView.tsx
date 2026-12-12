'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  FolderOpen,
  HardDrive,
  Image as ImageIcon,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sliders,
  Star,
  Upload,
} from 'lucide-react';
import { getPhase1Dictionary } from '@/lib/i18n/phase1Dictionary';
import { getPhase2Dictionary } from '@/lib/i18n/phase2Dictionary';
import { localePath, type Locale } from '@/lib/i18n/types';
import {
  CloudApiError,
  fetchCloudStatus,
  fetchDashboardSummary,
  type CloudStatusResponse,
  type DashboardSummaryDto,
} from '@/lib/cloud/client';
import { formatBytesDecimal } from '@/lib/image/signatures';
import { getLocalizedTool } from '@/lib/tools/registry';
import { AccountShell } from './AccountShell';
import { UserAvatar } from './UserAvatar';

interface DashboardViewProps {
  locale: Locale;
}

const QUICK_TOOL_SLUGS = [
  'image-editor',
  'image-converter',
  'compress-image',
  'resize-image',
] as const;

export function DashboardView({ locale }: DashboardViewProps) {
  const p1 = getPhase1Dictionary(locale);
  const p2 = getPhase2Dictionary(locale);
  const d = p1.dashboard;

  const [status, setStatus] = useState<CloudStatusResponse | null>(null);
  const [summary, setSummary] = useState<DashboardSummaryDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSessionExpired(false);
    try {
      const st = await fetchCloudStatus();
      setStatus(st);
      if (st.authenticated && st.services.database) {
        const dash = await fetchDashboardSummary();
        setSummary(dash);
      } else {
        setSummary(null);
      }
    } catch (err) {
      if (err instanceof CloudApiError && err.status === 401) {
        setSessionExpired(true);
      } else {
        setError(
          err instanceof Error ? err.message : getPhase1Dictionary(locale).dashboard.loadError
        );
      }
    } finally {
      setLoading(false);
    }
  }, [locale]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  const editorHref = localePath(locale, '/tools/image-editor');
  const projectsHref = localePath(locale, '/projects');
  const imagesHref = localePath(locale, '/images');
  const favoritesHref = localePath(locale, '/favorites');
  const historyHref = localePath(locale, '/history');
  const securityHref = localePath(locale, '/settings/security');

  const displayName =
    summary?.user.displayName ||
    summary?.user.fullName ||
    status?.user?.displayName ||
    status?.user?.name ||
    status?.user?.email?.split('@')[0] ||
    '';

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(locale === 'es' ? 'es-ES' : 'en-US', {
        dateStyle: 'medium',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <AccountShell
      locale={locale}
      activeSection="dashboard"
      title={displayName ? `${d.welcomePrefix} ${displayName}` : d.pageTitle}
      subtitle={d.subtitle}
      status={status}
      loading={loading}
      sessionExpired={sessionExpired}
      headerActions={
        <>
          <a
            href={editorHref}
            data-testid="dashboard-create-project"
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-sky-700 px-4 text-xs font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{d.createProjectCta}</span>
          </a>
          <a
            href={imagesHref}
            data-testid="dashboard-upload-image"
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>{d.uploadImageCta}</span>
          </a>
        </>
      }
    >
      {/* Error Recovery */}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-50 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-200"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{d.retryButton}</span>
          </button>
        </div>
      )}

      {/* Email verification reminder (real state from Neon Auth) */}
      {summary && !summary.user.emailVerified && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
            <span>{d.verifyEmailReminder}</span>
          </div>
          <a
            href={securityHref}
            className="font-semibold text-amber-900 underline hover:text-amber-700 dark:text-amber-200"
          >
            {d.manageSecurity}
          </a>
        </div>
      )}

      {summary?.schemaPending && (
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-200">
          {d.schemaPendingNotice}
        </div>
      )}

      {/* Real Database Statistics Grid (Zero Fake Numbers) */}
      {summary && (
        <>
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:hidden dark:border-slate-800 dark:bg-slate-900">
            <UserAvatar
              name={summary.user.displayName || summary.user.fullName}
              email={summary.user.email}
              avatarUrl={summary.user.avatarUrl}
              size="md"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-950 dark:text-white">
                {displayName}
              </p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {summary.user.email}
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <a
              href={projectsHref}
              className="rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-sky-500 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>{d.totalProjects}</span>
                <FolderOpen className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              </div>
              <p
                data-testid="dashboard-stat-projects"
                className="mt-2 text-2xl font-extrabold tabular-nums text-slate-950 dark:text-white"
              >
                {summary.stats.totalProjects}
              </p>
            </a>

            <a
              href={imagesHref}
              className="rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-sky-500 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>{d.totalImages}</span>
                <ImageIcon className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              </div>
              <p
                data-testid="dashboard-stat-images"
                className="mt-2 text-2xl font-extrabold tabular-nums text-slate-950 dark:text-white"
              >
                {summary.stats.totalImages}
              </p>
            </a>

            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>{d.storageUsed}</span>
                <HardDrive className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              </div>
              <p
                data-testid="dashboard-stat-storage"
                className="mt-2 text-2xl font-extrabold tabular-nums text-slate-950 dark:text-white"
              >
                {formatBytesDecimal(summary.stats.storageBytesUsed)}
              </p>
            </div>

            <a
              href={favoritesHref}
              className="rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-sky-500 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>{d.favoriteToolsCount}</span>
                <Star className="h-4 w-4 text-amber-500" aria-hidden="true" />
              </div>
              <p
                data-testid="dashboard-stat-favorites"
                className="mt-2 text-2xl font-extrabold tabular-nums text-slate-950 dark:text-white"
              >
                {summary.stats.totalFavorites}
              </p>
            </a>
          </div>

          {/* DB-backed Encrypted Storage Breakdown (Task 07 — zero invented quotas) */}
          {summary.storageUsage && (
            <section
              aria-labelledby="dashboard-storage-breakdown-heading"
              data-testid="dashboard-storage-breakdown"
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2
                    id="dashboard-storage-breakdown-heading"
                    className="text-sm font-bold text-slate-950 dark:text-white"
                  >
                    {p2.storage.sectionTitle}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {p2.storage.sectionSubtitle}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{p2.storage.encryptedBadge}</span>
                </span>
              </div>

              {summary.storageUsage.configuredQuotaBytes !== null ? (
                <div className="mt-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {p2.storage.measuredUsage}:{' '}
                      <span className="font-mono tabular-nums">
                        {formatBytesDecimal(summary.storageUsage.encryptedBytesTotal)}
                      </span>{' '}
                      /{' '}
                      <span className="font-mono tabular-nums">
                        {formatBytesDecimal(summary.storageUsage.configuredQuotaBytes)}
                      </span>
                    </span>
                    <span className="text-slate-600 dark:text-slate-400">
                      {p2.storage.availableQuota}:{' '}
                      <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                        {formatBytesDecimal(summary.storageUsage.availableBytes ?? 0)}
                      </span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-sky-600 transition-all dark:bg-sky-400"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            (summary.storageUsage.encryptedBytesTotal /
                              Math.max(1, summary.storageUsage.configuredQuotaBytes)) *
                              100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
                  {p2.storage.noQuotaConfigured}
                </p>
              )}

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {p2.storage.originals} ({summary.storageUsage.originalCount})
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-950 dark:text-white">
                    {formatBytesDecimal(summary.storageUsage.originalBytes)}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {p2.storage.watermarks} ({summary.storageUsage.watermarkCount})
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-950 dark:text-white">
                    {formatBytesDecimal(summary.storageUsage.watermarkBytes)}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {p2.storage.avatars} ({summary.storageUsage.avatarCount})
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-950 dark:text-white">
                    {formatBytesDecimal(summary.storageUsage.avatarBytes)}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {p2.storage.previews}
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-950 dark:text-white">
                    {formatBytesDecimal(summary.storageUsage.previewBytes)}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {p2.storage.encryptionOverhead}
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-950 dark:text-white">
                    {formatBytesDecimal(summary.storageUsage.encryptionOverheadBytes)}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <span>
                  {p2.storage.plaintextBase}:{' '}
                  <strong className="font-mono text-slate-700 dark:text-slate-300">
                    {formatBytesDecimal(summary.storageUsage.plaintextBytesTotal)}
                  </strong>{' '}
                  · {p2.storage.totalStoredImages}:{' '}
                  <strong className="font-mono text-slate-700 dark:text-slate-300">
                    {summary.storageUsage.totalStoredImages}
                  </strong>
                </span>
                <span>
                  {p2.storage.maxFileLimitPrefix}{' '}
                  <strong className="font-mono text-slate-700 dark:text-slate-300">
                    {formatBytesDecimal(summary.storageUsage.maxUploadBytes)}
                  </strong>
                </span>
              </div>
            </section>
          )}

          {/* Quick Access Core Tools */}
          <div className="space-y-3">
            <h2 className="text-base font-bold text-slate-950 dark:text-white">
              {d.quickToolsTitle}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {QUICK_TOOL_SLUGS.map((slug) => {
                const t = getLocalizedTool(slug, locale);
                if (!t) return null;
                return (
                  <a
                    key={slug}
                    href={localePath(locale, `/tools/${slug}`)}
                    className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-sky-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-400"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <Sliders className="h-4 w-4 text-sky-700 dark:text-sky-400" aria-hidden="true" />
                        <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-600" aria-hidden="true" />
                      </div>
                      <h3 className="mt-2.5 text-sm font-bold text-slate-950 dark:text-white">
                        {t.name}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                        {t.description}
                      </p>
                    </div>
                  </a>
                );
              })}
            </div>
          </div>

          {/* Recent Projects + Recent Images */}
          <div className="grid gap-6 xl:grid-cols-2">
            {/* Recent Projects */}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-950 dark:text-white">
                  {d.recentProjectsTitle}
                </h2>
                <a
                  href={projectsHref}
                  className="text-xs font-semibold text-sky-700 hover:underline dark:text-sky-400"
                >
                  {d.viewAll}
                </a>
              </div>
              {summary.recentProjects.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 p-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                  {d.emptyProjects}
                </p>
              ) : (
                <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                  {summary.recentProjects.map((proj) => (
                    <li key={proj.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                          {proj.originalAsset ? (
                            <img
                              src={proj.originalAsset.thumbnailUrl}
                              alt={proj.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-slate-400">
                              <FolderOpen className="h-4 w-4" aria-hidden="true" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-950 dark:text-white">
                            {proj.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            v{proj.revision} · {formatDate(proj.updatedAt)}
                          </p>
                        </div>
                      </div>
                      <a
                        href={`${editorHref}?project=${encodeURIComponent(proj.id)}`}
                        className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:border-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        {p1.favorites.openTool}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Recent Images */}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-950 dark:text-white">
                  {d.recentImagesTitle}
                </h2>
                <a
                  href={imagesHref}
                  className="text-xs font-semibold text-sky-700 hover:underline dark:text-sky-400"
                >
                  {d.viewAll}
                </a>
              </div>
              {summary.recentImages.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 p-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                  {d.emptyImages}
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {summary.recentImages.map((img) => (
                    <a
                      key={img.id}
                      href={`${editorHref}?asset=${encodeURIComponent(img.id)}`}
                      className="group overflow-hidden rounded-lg border border-slate-200 bg-slate-50 transition-colors hover:border-sky-500 dark:border-slate-800 dark:bg-slate-950"
                    >
                      <div className="aspect-video w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
                        <img
                          src={img.thumbnailUrl}
                          alt={img.originalFilename}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="p-2">
                        <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                          {img.originalFilename}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">
                          {formatBytesDecimal(img.byteSize)}
                        </p>
                      </div>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Favorites & Recent Tool Activity */}
          <div className="grid gap-6 xl:grid-cols-2">
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-950 dark:text-white">
                  <Star className="h-4 w-4 text-amber-500" aria-hidden="true" />
                  <span>{d.favoritesTitle}</span>
                </h2>
                <a
                  href={favoritesHref}
                  className="text-xs font-semibold text-sky-700 hover:underline dark:text-sky-400"
                >
                  {d.viewAll}
                </a>
              </div>
              {summary.favoriteTools.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 p-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                  {d.emptyFavorites}
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {summary.favoriteTools.map((fav) => {
                    const tool = getLocalizedTool(fav.toolSlug, locale);
                    if (!tool) return null;
                    return (
                      <a
                        key={fav.toolSlug}
                        href={localePath(locale, `/tools/${fav.toolSlug}`)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <Star className="h-3 w-3 fill-amber-400 text-amber-500" aria-hidden="true" />
                        <span>{tool.name}</span>
                      </a>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-950 dark:text-white">
                  <Clock className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                  <span>{d.recentActivityTitle}</span>
                </h2>
                <a
                  href={historyHref}
                  className="text-xs font-semibold text-sky-700 hover:underline dark:text-sky-400"
                >
                  {d.viewAll}
                </a>
              </div>
              {summary.recentTools.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 p-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                  {d.emptyActivity}
                </p>
              ) : (
                <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                  {summary.recentTools.slice(0, 6).map((item) => {
                    const tool = getLocalizedTool(item.toolSlug, locale);
                    if (!tool) return null;
                    return (
                      <li key={item.toolSlug} className="flex items-center justify-between gap-3 py-2">
                        <div className="min-w-0">
                          <a
                            href={localePath(locale, `/tools/${item.toolSlug}`)}
                            className="truncate text-sm font-semibold text-slate-900 hover:text-sky-700 dark:text-white dark:hover:text-sky-400"
                          >
                            {tool.name}
                          </a>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {p1.history.usageCountLabel.replace('{count}', String(item.usageCount))} ·{' '}
                            {formatDate(item.lastUsedAt)}
                          </p>
                        </div>
                        <a
                          href={localePath(locale, `/tools/${item.toolSlug}`)}
                          className="shrink-0 text-xs font-semibold text-sky-700 hover:underline dark:text-sky-400"
                        >
                          {p1.history.openTool}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </AccountShell>
  );
}
