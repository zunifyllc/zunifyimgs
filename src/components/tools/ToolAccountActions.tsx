'use client';

import { useEffect, useRef, useState } from 'react';
import { Star } from 'lucide-react';
import { getPhase1Dictionary } from '@/lib/i18n/phase1Dictionary';
import { localePath, type Locale } from '@/lib/i18n/types';
import {
  addFavoriteTool,
  fetchCloudStatus,
  fetchFavoriteTools,
  recordToolHistoryUsage,
  removeFavoriteTool,
} from '@/lib/cloud/client';

interface ToolAccountActionsProps {
  locale: Locale;
  toolSlug: string;
}

/**
 * Authenticated tool-page helper:
 * - Renders a Star Favorite toggle button.
 * - For signed-in users ONLY, records toolSlug usage (no files/filenames/EXIF ever sent).
 * - For guests, renders an unobtrusive link to sign in and sends ZERO history requests.
 */
export function ToolAccountActions({ locale, toolSlug }: ToolAccountActionsProps) {
  const p1 = getPhase1Dictionary(locale);
  const favDict = p1.favorites;

  const [authState, setAuthState] = useState<'loading' | 'guest' | 'authenticated'>('loading');
  const [isFavorite, setIsFavorite] = useState(false);
  const [toggling, setToggling] = useState(false);
  const recordedSlugRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchCloudStatus()
      .then(async (status) => {
        if (!active) return;
        if (!status.authenticated || !status.services.database) {
          setAuthState('guest');
          return;
        }
        setAuthState('authenticated');

        // Record privacy-safe tool slug usage once per visit for authenticated users only
        if (recordedSlugRef.current !== toolSlug) {
          recordedSlugRef.current = toolSlug;
          void recordToolHistoryUsage(toolSlug);
        }

        try {
          const favs = await fetchFavoriteTools();
          if (active) {
            setIsFavorite(favs.some((f) => f.toolSlug === toolSlug));
          }
        } catch {
          // Non-critical if favorites table is awaiting migration
        }
      })
      .catch(() => {
        if (active) setAuthState('guest');
      });

    return () => {
      active = false;
    };
  }, [toolSlug]);

  const handleToggleFavorite = async () => {
    if (authState !== 'authenticated' || toggling) return;
    setToggling(true);
    const next = !isFavorite;
    setIsFavorite(next);
    try {
      if (next) {
        await addFavoriteTool(toolSlug);
      } else {
        await removeFavoriteTool(toolSlug);
      }
    } catch {
      setIsFavorite(!next);
    } finally {
      setToggling(false);
    }
  };

  if (authState === 'loading') {
    return null;
  }

  if (authState === 'guest') {
    return (
      <a
        href={`${localePath(locale, '/sign-in')}?next=${encodeURIComponent(localePath(locale, `/tools/${toolSlug}`))}`}
        title={favDict.signInPrompt}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 transition-colors hover:border-amber-300 hover:text-amber-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-amber-600 dark:hover:text-amber-300"
      >
        <Star className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">{favDict.addFavorite}</span>
      </a>
    );
  }

  return (
    <button
      type="button"
      disabled={toggling}
      onClick={() => void handleToggleFavorite()}
      aria-pressed={isFavorite}
      data-testid="tool-favorite-toggle"
      className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
        isFavorite
          ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200'
          : 'border-slate-200 bg-white text-slate-700 hover:border-amber-300 hover:text-amber-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-amber-600'
      }`}
    >
      <Star
        className={`h-3.5 w-3.5 ${isFavorite ? 'fill-amber-400 text-amber-500' : ''}`}
        aria-hidden="true"
      />
      <span>{isFavorite ? favDict.favoritedLabel : favDict.addFavorite}</span>
    </button>
  );
}
