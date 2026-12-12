'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  Image as ImageIcon,
  LayoutGrid,
  List,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { getPhase1Dictionary } from '@/lib/i18n/phase1Dictionary';
import { getPhase2Dictionary } from '@/lib/i18n/phase2Dictionary';
import { localePath, type Locale } from '@/lib/i18n/types';
import {
  bulkDeleteUserAssets,
  CloudApiError,
  deleteUserAsset,
  fetchCloudStatus,
  fetchUserAssetsPage,
  uploadPrivateAsset,
  type CloudAssetDto,
  type CloudStatusResponse,
  type ListSortOption,
} from '@/lib/cloud/client';
import { formatBytesDecimal } from '@/lib/image/signatures';
import { inspectAndDecodeFile, releaseDecodedSource } from '@/lib/image/pipeline';
import { AccountShell } from './AccountShell';

interface MediaLibraryViewProps {
  locale: Locale;
}

interface BlockingProject {
  id: string;
  title: string;
  role?: 'original' | 'watermark' | 'both';
}

type UploadItemStatus = 'queued' | 'validating' | 'uploading' | 'done' | 'failed' | 'canceled';

interface UploadQueueItem {
  id: string;
  file: File;
  signatureKey: string;
  idempotencyKey: string;
  status: UploadItemStatus;
  progress: number;
  error: string | null;
}

const PAGE_SIZE = 12;

function createUploadId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function MediaLibraryView({ locale }: MediaLibraryViewProps) {
  const dict = getDictionary(locale);
  const acc = dict.account;
  const p1 = getPhase1Dictionary(locale);
  const p2 = getPhase2Dictionary(locale);
  const lib = p1.library;

  const [status, setStatus] = useState<CloudStatusResponse | null>(null);
  const [assets, setAssets] = useState<CloudAssetDto[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [storageBytesUsed, setStorageBytesUsed] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([]);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters & view mode
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [sort, setSort] = useState<ListSortOption>('newest');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Preview lightbox
  const [previewAsset, setPreviewAsset] = useState<CloudAssetDto | null>(null);

  // Single & Bulk delete
  const [deletingAsset, setDeletingAsset] = useState<CloudAssetDto | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [blockingProjects, setBlockingProjects] = useState<BlockingProject[]>([]);
  const [isDeleting, setIsDeleting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());
  const uploading = uploadQueue.some(
    (item) => item.status === 'queued' || item.status === 'validating' || item.status === 'uploading'
  );

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 220);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadPage = useCallback(
    async (offset: number, append: boolean) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setErrorMsg(null);
      setSessionExpired(false);
      try {
        let currentStatus = status;
        if (!currentStatus || !append) {
          currentStatus = await fetchCloudStatus();
          setStatus(currentStatus);
        }
        if (currentStatus.services.allConfigured && currentStatus.authenticated) {
          const page = await fetchUserAssetsPage({
            q: debouncedQuery || undefined,
            sort,
            limit: PAGE_SIZE,
            offset,
          });
          setAssets((prev) => (append ? [...prev, ...page.assets] : page.assets));
          setTotal(page.total);
          setHasMore(page.hasMore);
          setStorageBytesUsed(page.storageBytesUsed);
          if (!append) {
            setSelectedIds(new Set());
          }
        } else {
          setAssets([]);
          setTotal(0);
          setHasMore(false);
          setStorageBytesUsed(0);
        }
      } catch (err) {
        if (err instanceof CloudApiError && err.status === 401) {
          setSessionExpired(true);
        } else {
          setErrorMsg(err instanceof Error ? err.message : 'Failed to load images.');
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [debouncedQuery, sort]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadPage(0, false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadPage]);

  const formatUploadError = useCallback(
    (err: unknown): string => {
      if (err instanceof CloudApiError) {
        if (err.code === 'UPLOAD_CANCELED') return p2.upload.statusCanceled;
        if (err.code === 'STORAGE_QUOTA_EXCEEDED') return p2.upload.quotaExceededError;
        if (err.code === 'ENCRYPTION_NOT_CONFIGURED') return p2.upload.encryptionNotConfiguredError;
        if (err.code === 'STORAGE_BINARY_TYPE_REJECTED') return p2.upload.binaryRejectedError;
        if (err.code === 'FILE_TOO_LARGE' || err.status === 413) {
          const maxBytes =
            (typeof err.data?.maxUploadBytes === 'number' ? err.data.maxUploadBytes : null) ??
            status?.services.maxUploadBytes ??
            4 * 1024 * 1024;
          return p2.upload.fileTooLargeError((maxBytes / (1024 * 1024)).toFixed(1));
        }
      }
      return err instanceof Error ? err.message : 'Could not upload image.';
    },
    [p2.upload, status?.services.maxUploadBytes]
  );

  const runQueueItem = useCallback(
    async (item: UploadQueueItem) => {
      const controller = new AbortController();
      abortControllersRef.current.set(item.id, controller);

      const updateItem = (patch: Partial<UploadQueueItem>) => {
        setUploadQueue((prev) => prev.map((entry) => (entry.id === item.id ? { ...entry, ...patch } : entry)));
      };

      const maxBytes = status?.services.maxUploadBytes ?? 25 * 1024 * 1024;
      if (item.file.size > maxBytes) {
        updateItem({
          status: 'failed',
          progress: 0,
          error: p2.upload.fileTooLargeError((maxBytes / (1024 * 1024)).toFixed(1)),
        });
        abortControllersRef.current.delete(item.id);
        return;
      }

      updateItem({ status: 'validating', progress: 0, error: null });
      let decoded = null;
      try {
        decoded = await inspectAndDecodeFile(item.file, { signal: controller.signal });
        let previewBlob: Blob | null = null;
        if (decoded.signature.format === 'heic') {
          previewBlob = await new Promise<Blob | null>((resolve) => {
            decoded!.canvas.toBlob((b: Blob | null) => resolve(b), 'image/jpeg', 0.8);
          });
        }
        updateItem({ status: 'uploading', progress: 2 });
        const created = await uploadPrivateAsset({
          file: item.file,
          purpose: 'original',
          width: decoded.width,
          height: decoded.height,
          hasTransparency: decoded.hasTransparency,
          previewBlob,
          idempotencyKey: item.idempotencyKey,
          signal: controller.signal,
          onProgress: (pct) => {
            updateItem({ status: 'uploading', progress: pct });
          },
        });
        updateItem({ status: 'done', progress: 100, error: null });
        setAssets((prev) => {
          if (prev.some((a) => a.id === created.id)) return prev;
          return [created, ...prev];
        });
        setTotal((prev) => prev + 1);
        setStorageBytesUsed((prev) => prev + created.byteSize);
      } catch (err) {
        const isCanceled =
          controller.signal.aborted ||
          (err instanceof CloudApiError && err.code === 'UPLOAD_CANCELED') ||
          (err instanceof DOMException && err.name === 'AbortError');
        if (isCanceled) {
          updateItem({ status: 'canceled', progress: 0, error: null });
        } else {
          const msg = formatUploadError(err);
          updateItem({ status: 'failed', error: msg });
          setErrorMsg(msg);
        }
      } finally {
        releaseDecodedSource(decoded);
        abortControllersRef.current.delete(item.id);
      }
    },
    [formatUploadError, p2.upload, status?.services.maxUploadBytes]
  );

  const handleSelectFiles = useCallback(
    (files: FileList | File[]) => {
      setErrorMsg(null);
      const picked = Array.from(files);
      if (picked.length === 0) return;

      const activeSigs = new Set(
        uploadQueue
          .filter((i) => i.status === 'queued' || i.status === 'validating' || i.status === 'uploading')
          .map((i) => i.signatureKey)
      );

      const newItems: UploadQueueItem[] = [];
      for (const file of picked) {
        const sigKey = `${file.name}:${file.size}:${file.lastModified}`;
        if (activeSigs.has(sigKey)) continue;
        activeSigs.add(sigKey);
        newItems.push({
          id: createUploadId('q'),
          file,
          signatureKey: sigKey,
          idempotencyKey: createUploadId('upl'),
          status: 'queued',
          progress: 0,
          error: null,
        });
      }

      if (newItems.length === 0) return;
      setUploadQueue((prev) => [...newItems, ...prev]);

      // Process newly queued files sequentially to avoid saturating bandwidth or rate limits
      void (async () => {
        for (const item of newItems) {
          await runQueueItem(item);
        }
      })();
    },
    [runQueueItem, uploadQueue]
  );

  const handleCancelUpload = (itemId: string) => {
    const ctrl = abortControllersRef.current.get(itemId);
    if (ctrl) {
      ctrl.abort();
    } else {
      setUploadQueue((prev) =>
        prev.map((item) =>
          item.id === itemId && item.status === 'queued'
            ? { ...item, status: 'canceled', progress: 0 }
            : item
        )
      );
    }
  };

  const handleRetryUpload = (itemId: string) => {
    const target = uploadQueue.find((i) => i.id === itemId);
    if (!target) return;
    const retryItem: UploadQueueItem = {
      ...target,
      idempotencyKey: createUploadId('upl'),
      status: 'queued',
      progress: 0,
      error: null,
    };
    setUploadQueue((prev) => prev.map((i) => (i.id === itemId ? retryItem : i)));
    void runQueueItem(retryItem);
  };

  const handleClearFinishedUploads = () => {
    setUploadQueue((prev) =>
      prev.filter(
        (i) => i.status === 'queued' || i.status === 'validating' || i.status === 'uploading'
      )
    );
  };

  const handleDeleteAsset = async (forceDeleteProjects: boolean) => {
    if (!deletingAsset) return;
    setIsDeleting(true);
    setErrorMsg(null);
    try {
      await deleteUserAsset(deletingAsset.id, { forceDeleteProjects });
      setAssets((prev) => prev.filter((a) => a.id !== deletingAsset.id));
      setTotal((prev) => Math.max(0, prev - 1));
      setStorageBytesUsed((prev) => Math.max(0, prev - deletingAsset.byteSize));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(deletingAsset.id);
        return next;
      });
      setDeletingAsset(null);
      setBlockingProjects([]);
    } catch (err) {
      if (err instanceof CloudApiError && err.status === 409 && err.code === 'ASSET_IN_USE') {
        const blockers = Array.isArray(err.data?.blockingProjects)
          ? (err.data?.blockingProjects as BlockingProject[])
          : [];
        setBlockingProjects(blockers);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Could not delete image.');
        setDeletingAsset(null);
        setBlockingProjects([]);
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const handleBulkDelete = async (forceDeleteProjects: boolean) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setIsDeleting(true);
    setErrorMsg(null);
    try {
      const res = await bulkDeleteUserAssets(ids, { forceDeleteProjects });
      const removed = new Set(res.deletedIds);
      const removedBytes = assets
        .filter((a) => removed.has(a.id))
        .reduce((sum, a) => sum + a.byteSize, 0);
      setAssets((prev) => prev.filter((a) => !removed.has(a.id)));
      setTotal((prev) => Math.max(0, prev - res.deletedCount));
      setStorageBytesUsed((prev) => Math.max(0, prev - removedBytes));
      setSelectedIds(new Set());
      setBulkDeleteOpen(false);
      setBlockingProjects([]);
    } catch (err) {
      if (err instanceof CloudApiError && err.status === 409 && err.code === 'ASSET_IN_USE') {
        const blockers = Array.isArray(err.data?.blockingProjects)
          ? (err.data?.blockingProjects as BlockingProject[])
          : [];
        setBlockingProjects(blockers);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Could not delete selected images.');
        setBulkDeleteOpen(false);
        setBlockingProjects([]);
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === assets.length && assets.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(assets.map((a) => a.id)));
    }
  };

  const formatDate = (iso?: string) => {
    if (!iso) return '';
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
      activeSection="images"
      title={acc.imagesTitle}
      subtitle={acc.imagesSubtitle}
      status={status}
      loading={loading}
      sessionExpired={sessionExpired}
      headerActions={
        status?.services.allConfigured && status.authenticated ? (
          <>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".jpg,.jpeg,.png,.webp,.gif,.bmp,.avif,.heic,.heif,image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif,image/heic,image/heif"
              className="sr-only"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  handleSelectFiles(e.target.files);
                }
                e.currentTarget.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              data-testid="library-upload-button"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-sky-700 px-4 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-60 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{uploading ? acc.imagesUploading : acc.imagesUploadCta}</span>
            </button>
          </>
        ) : undefined
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span>
          {p2.upload.selectMultipleHint}
          {status?.services.maxUploadBytes
            ? ` · ${p2.storage.maxFileLimitPrefix} ${formatBytesDecimal(status.services.maxUploadBytes)}`
            : ''}
        </span>
        <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
          {lib.storageSummary.replace('{size}', formatBytesDecimal(storageBytesUsed))}
        </span>
      </div>

      {/* Multi-file Upload Queue with Real Progress, Cancel, and Retry */}
      {uploadQueue.length > 0 && (
        <section
          aria-label={p2.upload.queueTitle}
          data-testid="library-upload-queue"
          className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
              {p2.upload.queueTitle} ({uploadQueue.length})
            </h2>
            {uploadQueue.some(
              (i) => i.status === 'done' || i.status === 'failed' || i.status === 'canceled'
            ) && (
              <button
                type="button"
                onClick={handleClearFinishedUploads}
                className="text-xs font-semibold text-sky-700 hover:underline dark:text-sky-400"
              >
                {p2.upload.clearFinished}
              </button>
            )}
          </div>
          <ul className="space-y-2.5">
            {uploadQueue.map((item) => {
              const statusText =
                item.status === 'queued'
                  ? p2.upload.statusQueued
                  : item.status === 'validating'
                    ? p2.upload.statusValidating
                    : item.status === 'uploading'
                      ? p2.upload.uploadProgressLabel(item.progress)
                      : item.status === 'done'
                        ? p2.upload.statusDone
                        : item.status === 'canceled'
                          ? p2.upload.statusCanceled
                          : p2.upload.statusFailed;
              return (
                <li
                  key={item.id}
                  data-testid={`upload-queue-item-${item.status}`}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {item.file.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatBytesDecimal(item.file.size)} · {statusText}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {item.status === 'done' && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      )}
                      {(item.status === 'queued' ||
                        item.status === 'validating' ||
                        item.status === 'uploading') && (
                        <button
                          type="button"
                          onClick={() => handleCancelUpload(item.id)}
                          className="inline-flex h-7 items-center rounded-md border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          {p2.upload.cancelButton}
                        </button>
                      )}
                      {(item.status === 'failed' || item.status === 'canceled') && (
                        <button
                          type="button"
                          onClick={() => handleRetryUpload(item.id)}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-sky-300 bg-sky-50 px-2 text-[11px] font-semibold text-sky-800 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200"
                        >
                          <RefreshCw className="h-3 w-3" aria-hidden="true" />
                          <span>{p2.upload.retryButton}</span>
                        </button>
                      )}
                    </div>
                  </div>
                  {(item.status === 'uploading' || item.status === 'done') && (
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all ${
                          item.status === 'done'
                            ? 'bg-emerald-600 dark:bg-emerald-400'
                            : 'bg-sky-600 dark:bg-sky-400'
                        }`}
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                  )}
                  {item.error && (
                    <p className="mt-1.5 text-[11px] font-medium text-rose-700 dark:text-rose-300">
                      {item.error}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-xs font-semibold underline"
          >
            {acc.cancelAction}
          </button>
        </div>
      )}

      {/* Search, Sort & View Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative min-w-[200px] flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={lib.searchImagesPlaceholder}
            aria-label={lib.searchImagesPlaceholder}
            className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-xs text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="images-sort-select">
            {lib.sortLabel}
          </label>
          <select
            id="images-sort-select"
            value={sort}
            onChange={(e) => setSort(e.target.value as ListSortOption)}
            className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="newest">{lib.sortNewest}</option>
            <option value="oldest">{lib.sortOldest}</option>
            <option value="name">{lib.sortName}</option>
          </select>

          <div className="inline-flex rounded-lg border border-slate-300 p-0.5 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label={lib.viewGrid}
              aria-pressed={viewMode === 'grid'}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-md ${
                viewMode === 'grid'
                  ? 'bg-sky-700 text-white dark:bg-sky-500 dark:text-slate-950'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label={lib.viewList}
              aria-pressed={viewMode === 'list'}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-md ${
                viewMode === 'list'
                  ? 'bg-sky-700 text-white dark:bg-sky-500 dark:text-slate-950'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              <List className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Multi-select Toolbar */}
      {assets.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleSelectAll}
              className="font-semibold text-sky-700 hover:underline dark:text-sky-400"
            >
              {selectedIds.size === assets.length ? lib.clearSelection : lib.selectAll}
            </button>
            <span>
              {lib.showingCount
                .replace('{shown}', String(assets.length))
                .replace('{total}', String(total))}
            </span>
          </div>

          {selectedIds.size > 0 && (
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-900 dark:text-white">
                {lib.selectedCount.replace('{count}', String(selectedIds.size))}
              </span>
              <button
                type="button"
                onClick={() => {
                  setBlockingProjects([]);
                  setBulkDeleteOpen(true);
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-rose-700 px-3 text-xs font-semibold text-white hover:bg-rose-800"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lib.bulkDelete}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {assets.length === 0 && !loading ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3 dark:border-slate-700 dark:bg-slate-900">
          <ImageIcon className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-950 dark:text-white">{acc.imagesEmptyTitle}</h2>
          <p className="mx-auto max-w-md text-sm text-slate-600 dark:text-slate-400">
            {acc.imagesEmptyBody}
          </p>
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="mt-2 inline-flex h-10 items-center gap-2 rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>{acc.imagesUploadCta}</span>
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="images-grid">
          {assets.map((asset) => {
            const refCount = asset.referencingProjects?.length ?? 0;
            const isSelected = selectedIds.has(asset.id);
            return (
              <article
                key={asset.id}
                className={`flex flex-col overflow-hidden rounded-xl border bg-white dark:bg-slate-900 ${
                  isSelected
                    ? 'border-sky-600 ring-1 ring-sky-600 dark:border-sky-400 dark:ring-sky-400'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="relative flex h-44 items-center justify-center overflow-hidden border-b border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
                  <label className="absolute left-2.5 top-2.5 z-10 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md bg-white/90 shadow-sm dark:bg-slate-900/90">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelect(asset.id)}
                      aria-label={`Select ${asset.originalFilename}`}
                      className="h-4 w-4 rounded border-slate-300 text-sky-700"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setPreviewAsset(asset)}
                    aria-label={`${lib.previewImage} ${asset.originalFilename}`}
                    className="h-full w-full focus:outline-none"
                  >
                    <img
                      src={asset.thumbnailUrl}
                      alt={asset.originalFilename}
                      className="h-full w-full object-contain"
                    />
                  </button>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
                  <div className="space-y-1">
                    <h2
                      className="truncate text-sm font-bold text-slate-950 dark:text-white"
                      title={asset.originalFilename}
                    >
                      {asset.originalFilename}
                    </h2>
                    <p className="font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
                      {asset.width && asset.height ? `${asset.width} × ${asset.height} px · ` : ''}
                      {formatBytesDecimal(asset.byteSize)}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {formatDate(asset.createdAt)}
                      {refCount > 0 ? ` · ${acc.usedByProjectsLabel.replace('{count}', String(refCount))}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 pt-2">
                    <a
                      href={localePath(locale, `/tools/image-editor?asset=${encodeURIComponent(asset.id)}`)}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-700 px-3 text-xs font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{acc.openInEditor}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setPreviewAsset(asset)}
                      title={lib.previewImage}
                      aria-label={`${lib.previewImage} ${asset.originalFilename}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <a
                      href={asset.contentUrl}
                      download={asset.originalFilename}
                      title={lib.downloadImage}
                      aria-label={`${lib.downloadImage} ${asset.originalFilename}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setDeletingAsset(asset);
                        setBlockingProjects([]);
                      }}
                      title={acc.deleteAction}
                      aria-label={`${acc.deleteAction} ${asset.originalFilename}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-rose-700 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <ul
          data-testid="images-list"
          className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900"
        >
          {assets.map((asset) => {
            const isSelected = selectedIds.has(asset.id);
            const refCount = asset.referencingProjects?.length ?? 0;
            return (
              <li key={asset.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => toggleSelect(asset.id)}
                  aria-label={`Select ${asset.originalFilename}`}
                  className="h-4 w-4 shrink-0 rounded border-slate-300 text-sky-700"
                />
                <button
                  type="button"
                  onClick={() => setPreviewAsset(asset)}
                  className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950"
                >
                  <img
                    src={asset.thumbnailUrl}
                    alt={asset.originalFilename}
                    className="h-full w-full object-cover"
                  />
                </button>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="truncate text-sm font-bold text-slate-950 dark:text-white">
                    {asset.originalFilename}
                  </p>
                  <p className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                    {asset.width && asset.height ? `${asset.width}×${asset.height} px · ` : ''}
                    {formatBytesDecimal(asset.byteSize)} · {formatDate(asset.createdAt)}
                    {refCount > 0 ? ` · ${acc.usedByProjectsLabel.replace('{count}', String(refCount))}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <a
                    href={localePath(locale, `/tools/image-editor?asset=${encodeURIComponent(asset.id)}`)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-sky-700 px-3 text-xs font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{acc.openInEditor}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setPreviewAsset(asset)}
                    aria-label={`${lib.previewImage} ${asset.originalFilename}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <a
                    href={asset.contentUrl}
                    download={asset.originalFilename}
                    aria-label={`${lib.downloadImage} ${asset.originalFilename}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setDeletingAsset(asset);
                      setBlockingProjects([]);
                    }}
                    aria-label={`${acc.deleteAction} ${asset.originalFilename}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-rose-700 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {hasMore && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            disabled={loadingMore}
            onClick={() => void loadPage(assets.length, true)}
            className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            {loadingMore ? lib.loadingMore : lib.loadMore}
          </button>
        </div>
      )}

      {/* Image Preview Modal */}
      {previewAsset && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
        >
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <h2 className="truncate text-sm font-bold text-slate-950 dark:text-white">
                {previewAsset.originalFilename}
              </h2>
              <button
                type="button"
                onClick={() => setPreviewAsset(null)}
                aria-label={lib.closePreview}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto bg-slate-100 p-4 dark:bg-slate-950">
              <img
                src={previewAsset.thumbnailUrl}
                alt={previewAsset.originalFilename}
                className="max-h-[55vh] max-w-full object-contain"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3.5 text-xs dark:border-slate-800">
              <div className="space-y-0.5 text-slate-600 dark:text-slate-400">
                <p className="font-semibold text-slate-900 dark:text-white">{lib.fileInfoLabel}</p>
                <p className="font-mono">
                  {previewAsset.detectedMime} ·{' '}
                  {previewAsset.width && previewAsset.height
                    ? `${previewAsset.width}×${previewAsset.height} px · `
                    : ''}
                  {formatBytesDecimal(previewAsset.byteSize)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={previewAsset.contentUrl}
                  download={previewAsset.originalFilename}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lib.downloadImage}</span>
                </a>
                <a
                  href={localePath(locale, `/tools/image-editor?asset=${encodeURIComponent(previewAsset.id)}`)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-sky-700 px-3.5 text-xs font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{acc.openInEditor}</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Single Delete Asset Confirmation / In-Use Dependency Modal */}
      {deletingAsset && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4 dark:border-slate-700 dark:bg-slate-900">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              {blockingProjects.length > 0 ? acc.deleteImageInUseTitle : acc.deleteImageConfirmTitle}
            </h2>
            <p className="truncate font-mono text-xs text-slate-700 dark:text-slate-300">
              {deletingAsset.originalFilename}
            </p>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {blockingProjects.length > 0 ? acc.deleteImageInUseBody : acc.deleteImageConfirmBody}
            </p>

            {blockingProjects.length > 0 && (
              <ul className="max-h-36 space-y-1 overflow-auto rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                {blockingProjects.map((p) => (
                  <li key={p.id} className="font-medium">
                    • {p.title}
                  </li>
                ))}
              </ul>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  setDeletingAsset(null);
                  setBlockingProjects([]);
                }}
                className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                {acc.cancelAction}
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleDeleteAsset(blockingProjects.length > 0)}
                className="h-10 rounded-lg bg-rose-700 px-4 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
              >
                {blockingProjects.length > 0 ? acc.deleteImageAndProjectsButton : acc.deleteAction}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Assets Confirmation Modal */}
      {bulkDeleteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4 dark:border-slate-700 dark:bg-slate-900">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              {blockingProjects.length > 0
                ? acc.deleteImageInUseTitle
                : lib.bulkDeleteConfirmTitle.replace('{count}', String(selectedIds.size))}
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {blockingProjects.length > 0 ? acc.deleteImageInUseBody : lib.bulkDeleteConfirmBody}
            </p>
            {blockingProjects.length > 0 && (
              <ul className="max-h-36 space-y-1 overflow-auto rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                {blockingProjects.map((p) => (
                  <li key={p.id} className="font-medium">
                    • {p.title}
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  setBulkDeleteOpen(false);
                  setBlockingProjects([]);
                }}
                className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                {acc.cancelAction}
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleBulkDelete(blockingProjects.length > 0)}
                className="h-10 rounded-lg bg-rose-700 px-4 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
              >
                {blockingProjects.length > 0 ? acc.deleteImageAndProjectsButton : lib.bulkDelete}
              </button>
            </div>
          </div>
        </div>
      )}
    </AccountShell>
  );
}
