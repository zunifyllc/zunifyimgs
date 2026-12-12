'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, Search, Star, Trash2 } from 'lucide-react';
import { getPhase1Dictionary } from '@/lib/i18n/phase1Dictionary';
import { localePath, type Locale } from '@/lib/i18n/types';
import {
  CloudApiError,
  fetchCloudStatus,
  fetchFavoriteTools,
  removeFavoriteTool,
  type CloudStatusResponse,
  type FavoriteToolDto,
} from '@/lib/cloud/client';
import { getLocalizedTool } from '@/lib/tools/registry';
import { AccountShell } from './AccountShell';

interface FavoritesViewProps {
  locale: Locale;
}

export function FavoritesView({ locale }: FavoritesViewProps) {
  const p1 = getPhase1Dictionary(locale);
  const favDict = p1.favorites;

  const [status, setStatus] = useState<CloudStatusResponse | null>(null);
  const [favorites, setFavorites] = useState<FavoriteToolDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [removingSlug, setRemovingSlug] = useState<string | null>(null);

  const loadFavorites = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    setSessionExpired(false);
    try {
      const s = await fetchCloudStatus();
      setStatus(s);
      if (s.authenticated && s.services.database) {
        const list = await fetchFavoriteTools();
        setFavorites(list);
      } else {
        setFavorites([]);
      }
    } catch (err) {
      if (err instanceof CloudApiError && err.status === 401) {
        setSessionExpired(true);
      } else {
        setErrorMsg(err instanceof Error ? err.message : p1.dashboard.loadError);
      }
    } finally {
      setLoading(false);
    }
  }, [p1.dashboard.loadError]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadFavorites();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadFavorites]);

  const resolvedItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return favorites
      .map((fav) => ({
        fav,
        tool: getLocalizedTool(fav.toolSlug, locale),
      }))
      .filter((item): item is { fav: FavoriteToolDto; tool: NonNullable<typeof item.tool> } => {
        if (!item.tool) return false;
        if (!q) return true;
        return (
          item.tool.name.toLowerCase().includes(q) ||
          item.tool.description.toLowerCase().includes(q) ||
          item.tool.slug.toLowerCase().includes(q)
        );
      });
  }, [favorites, locale, query]);

  const handleRemove = async (toolSlug: string) => {
    setRemovingSlug(toolSlug);
    setErrorMsg(null);
    try {
      await removeFavoriteTool(toolSlug);
      setFavorites((prev) => prev.filter((item) => item.toolSlug !== toolSlug));
    } catch (err) {
      if (err instanceof CloudApiError && err.status === 401) {
        setSessionExpired(true);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Could not remove favorite.');
      }
    } finally {
      setRemovingSlug(null);
    }
  };

  return (
    <AccountShell
      locale={locale}
      activeSection="favorites"
      title={favDict.pageTitle}
      subtitle={favDict.subtitle}
      status={status}
      loading={loading}
      sessionExpired={sessionExpired}
      headerActions={
        <a
          href={localePath(locale, '/tools')}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <span>{favDict.browseToolsCta}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      }
    >
      {errorMsg && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
          <button type="button" onClick={() => void loadFavorites()} className="text-xs font-semibold underline">
            {p1.dashboard.retryButton}
          </button>
        </div>
      )}

      {favorites.length > 0 && (
        <div className="relative max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={favDict.searchPlaceholder}
            className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
      )}

      {favorites.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3 dark:border-slate-700 dark:bg-slate-900">
          <Star className="mx-auto h-9 w-9 text-amber-500" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-950 dark:text-white">{favDict.emptyTitle}</h2>
          <p className="mx-auto max-w-md text-sm text-slate-600 dark:text-slate-400">
            {favDict.emptyBody}
          </p>
          <a
            href={localePath(locale, '/tools')}
            className="mt-2 inline-flex h-10 items-center gap-2 rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950"
          >
            <span>{favDict.browseToolsCta}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      ) : resolvedItems.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          {favDict.noMatches}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="favorites-grid">
          {resolvedItems.map(({ fav, tool }) => (
            <article
              key={fav.toolSlug}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-950 dark:text-white">{tool.name}</h2>
                  <Star className="h-4 w-4 shrink-0 fill-amber-400 text-amber-500" aria-hidden="true" />
                </div>
                <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {tool.description}
                </p>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <a
                  href={localePath(locale, `/tools/${tool.slug}`)}
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-700 px-3 text-xs font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950"
                >
                  <span>{favDict.openTool}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  disabled={removingSlug === fav.toolSlug}
                  onClick={() => void handleRemove(fav.toolSlug)}
                  aria-label={`${favDict.removeFavorite}: ${tool.name}`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-rose-700 hover:bg-rose-50 disabled:opacity-50 dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </AccountShell>
  );
}
