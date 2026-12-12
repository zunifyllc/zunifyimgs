'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, Clock, ShieldCheck, Trash2 } from 'lucide-react';
import { getPhase1Dictionary } from '@/lib/i18n/phase1Dictionary';
import { localePath, type Locale } from '@/lib/i18n/types';
import {
  clearToolHistory,
  CloudApiError,
  fetchCloudStatus,
  fetchToolHistory,
  type CloudStatusResponse,
  type ToolHistoryEntryDto,
} from '@/lib/cloud/client';
import { getLocalizedTool } from '@/lib/tools/registry';
import { AccountShell } from './AccountShell';

interface HistoryViewProps {
  locale: Locale;
}

export function HistoryView({ locale }: HistoryViewProps) {
  const p1 = getPhase1Dictionary(locale);
  const histDict = p1.history;

  const [status, setStatus] = useState<CloudStatusResponse | null>(null);
  const [entries, setEntries] = useState<ToolHistoryEntryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [removingSlug, setRemovingSlug] = useState<string | null>(null);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    setSessionExpired(false);
    try {
      const s = await fetchCloudStatus();
      setStatus(s);
      if (s.authenticated && s.services.database) {
        const list = await fetchToolHistory();
        setEntries(list);
      } else {
        setEntries([]);
      }
    } catch (err) {
      if (err instanceof CloudApiError && err.status === 401) {
        setSessionExpired(true);
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : getPhase1Dictionary(locale).dashboard.loadError
        );
      }
    } finally {
      setLoading(false);
    }
  }, [locale]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadHistory();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadHistory]);

  const handleRemoveEntry = async (toolSlug: string) => {
    setRemovingSlug(toolSlug);
    setErrorMsg(null);
    try {
      await clearToolHistory(toolSlug);
      setEntries((prev) => prev.filter((item) => item.toolSlug !== toolSlug));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not remove history item.');
    } finally {
      setRemovingSlug(null);
    }
  };

  const handleClearAll = async () => {
    setClearingAll(true);
    setErrorMsg(null);
    try {
      await clearToolHistory();
      setEntries([]);
      setClearModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not clear history.');
    } finally {
      setClearingAll(false);
    }
  };

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(locale === 'es' ? 'es-ES' : 'en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <AccountShell
      locale={locale}
      activeSection="history"
      title={histDict.pageTitle}
      subtitle={histDict.subtitle}
      status={status}
      loading={loading}
      sessionExpired={sessionExpired}
      headerActions={
        entries.length > 0 ? (
          <button
            type="button"
            onClick={() => setClearModalOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-rose-300 bg-rose-50 px-4 text-xs font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{histDict.clearAllButton}</span>
          </button>
        ) : undefined
      }
    >
      {/* Privacy Guarantee Banner */}
      <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs leading-relaxed text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
        <span>{histDict.privacyBanner}</span>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
          <button type="button" onClick={() => void loadHistory()} className="text-xs font-semibold underline">
            {p1.dashboard.retryButton}
          </button>
        </div>
      )}

      {entries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3 dark:border-slate-700 dark:bg-slate-900">
          <Clock className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-950 dark:text-white">{histDict.emptyTitle}</h2>
          <p className="mx-auto max-w-md text-sm text-slate-600 dark:text-slate-400">
            {histDict.emptyBody}
          </p>
        </div>
      ) : (
        <ul
          data-testid="history-list"
          className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900"
        >
          {entries.map((entry) => {
            const tool = getLocalizedTool(entry.toolSlug, locale);
            const displayName = tool?.name ?? entry.toolSlug;
            return (
              <li
                key={entry.toolSlug}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="truncate text-sm font-bold text-slate-950 dark:text-white">
                    {displayName}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                    {histDict.usageCountLabel.replace('{count}', String(entry.usageCount))} ·{' '}
                    {histDict.lastUsedLabel}: {formatDate(entry.lastUsedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={localePath(locale, `/tools/${entry.toolSlug}`)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-sky-700 px-3 text-xs font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950"
                  >
                    <span>{histDict.openTool}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    disabled={removingSlug === entry.toolSlug}
                    onClick={() => void handleRemoveEntry(entry.toolSlug)}
                    aria-label={`${histDict.removeEntry} ${displayName}`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-rose-700 hover:bg-rose-50 disabled:opacity-50 dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Clear All Confirmation Modal */}
      {clearModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4 dark:border-slate-700 dark:bg-slate-900">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              {histDict.clearConfirmTitle}
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {histDict.clearConfirmBody}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={clearingAll}
                onClick={() => setClearModalOpen(false)}
                className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                {locale === 'es' ? 'Cancelar' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={clearingAll}
                onClick={() => void handleClearAll()}
                className="h-10 rounded-lg bg-rose-700 px-4 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
              >
                {clearingAll ? histDict.clearingButton : histDict.clearAllButton}
              </button>
            </div>
          </div>
        </div>
      )}
    </AccountShell>
  );
}
