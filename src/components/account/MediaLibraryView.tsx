'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  FolderOpen,
  Image as ImageIcon,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { localePath, type Locale } from '@/lib/i18n/types';
import {
  CloudApiError,
  deleteUserAsset,
  fetchCloudStatus,
  fetchUserAssets,
  uploadPrivateAsset,
  type CloudAssetDto,
  type CloudStatusResponse,
} from '@/lib/cloud/client';
import { formatBytesDecimal } from '@/lib/image/signatures';
import { inspectAndDecodeFile, releaseDecodedSource } from '@/lib/image/pipeline';
import { CloudUnavailableNotice } from './CloudUnavailableNotice';
import { AdsterraSlot } from '@/components/ads/AdsterraSlot';

interface MediaLibraryViewProps {
  locale: Locale;
}

interface BlockingProject {
  id: string;
  title: string;
  role: 'original' | 'watermark' | 'both';
}

export function MediaLibraryView({ locale }: MediaLibraryViewProps) {
  const dict = getDictionary(locale);
  const acc = dict.account;

  const [status, setStatus] = useState<CloudStatusResponse | null>(null);
  const [assets, setAssets] = useState<CloudAssetDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [deletingAsset, setDeletingAsset] = useState<CloudAssetDto | null>(null);
  const [blockingProjects, setBlockingProjects] = useState<BlockingProject[]>([]);
  const [isDeleting, setIsDeleting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const s = await fetchCloudStatus();
        if (!active) return;
        setStatus(s);
        if (s.services.allConfigured && s.authenticated) {
          const list = await fetchUserAssets();
          if (!active) return;
          setAssets(list);
        } else {
          setAssets([]);
        }
      } catch (err) {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load images.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleUploadFile = async (file: File) => {
    setUploading(true);
    setErrorMsg(null);
    let decoded = null;
    try {
      decoded = await inspectAndDecodeFile(file);
      let previewBlob: Blob | null = null;
      if (decoded.signature.format === 'heic') {
        previewBlob = await new Promise<Blob | null>((resolve) => {
          decoded!.canvas.toBlob((b: Blob | null) => resolve(b), 'image/jpeg', 0.85);
        });
      }
      const created = await uploadPrivateAsset({
        file,
        purpose: 'original',
        width: decoded.width,
        height: decoded.height,
        hasTransparency: decoded.hasTransparency,
        previewBlob,
      });
      setAssets((prev) => [created, ...prev]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not upload image.');
    } finally {
      releaseDecodedSource(decoded);
      setUploading(false);
    }
  };

  const handleDeleteAsset = async (forceDeleteProjects: boolean) => {
    if (!deletingAsset) return;
    setIsDeleting(true);
    setErrorMsg(null);
    try {
      await deleteUserAsset(deletingAsset.id, { forceDeleteProjects });
      setAssets((prev) => prev.filter((a) => a.id !== deletingAsset.id));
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
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
            {acc.imagesTitle}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{acc.imagesSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={localePath(locale, '/projects')}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <FolderOpen className="h-4 w-4" aria-hidden="true" />
            <span>{dict.nav.myProjects}</span>
          </a>
          {status?.services.allConfigured && status.authenticated && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.gif,.bmp,.avif,.heic,.heif,image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif,image/heic,image/heif"
                className="sr-only"
                onChange={(e) => {
                  const picked = e.target.files?.[0];
                  if (picked) void handleUploadFile(picked);
                  e.currentTarget.value = '';
                }}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                data-testid="library-upload-button"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-sky-700 px-4 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-60 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>{uploading ? acc.imagesUploading : acc.imagesUploadCta}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {status?.services.allConfigured && status.authenticated && (
        <p className="text-xs text-slate-500 dark:text-slate-400">{acc.imagesSupportedHint}</p>
      )}

      {/* Placement 1: Isolated horizontal banner outside private media grid */}
      <AdsterraSlot placement="horizontal" slotId="images-top" isolated />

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

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          {acc.loadingLabel}
        </div>
      ) : !status?.services.allConfigured ? (
        <CloudUnavailableNotice
          locale={locale}
          missingVariables={status?.services.missingVariables ?? []}
        />
      ) : !status.authenticated ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <ImageIcon className="mx-auto h-9 w-9 text-sky-700 dark:text-sky-400" aria-hidden="true" />
          <h2 className="text-lg font-bold text-slate-950 dark:text-white">{acc.signInRequiredTitle}</h2>
          <p className="mx-auto max-w-md text-sm text-slate-600 dark:text-slate-400">
            {acc.signInRequiredBody}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <a
              href={`${localePath(locale, '/sign-in')}?next=${encodeURIComponent(localePath(locale, '/images'))}`}
              className="inline-flex h-10 items-center rounded-lg bg-sky-700 px-5 text-sm font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950"
            >
              {dict.nav.signIn}
            </a>
            <a
              href={`${localePath(locale, '/sign-up')}?next=${encodeURIComponent(localePath(locale, '/images'))}`}
              className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {dict.nav.createAccount}
            </a>
          </div>
        </div>
      ) : assets.length === 0 ? (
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
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="images-grid">
          {assets.map((asset) => {
            const refCount = asset.referencingProjects?.length ?? 0;
            return (
              <article
                key={asset.id}
                className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex h-44 items-center justify-center overflow-hidden border-b border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
                  <img
                    src={asset.thumbnailUrl}
                    alt={asset.originalFilename}
                    className="h-full w-full object-contain"
                  />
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

                  <div className="flex items-center gap-2 pt-2">
                    <a
                      href={localePath(locale, `/tools/image-editor?asset=${encodeURIComponent(asset.id)}`)}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-700 px-3 text-xs font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{acc.openInEditor}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setDeletingAsset(asset);
                        setBlockingProjects([]);
                      }}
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
      )}

      {/* Delete Asset Confirmation / In-Use Dependency Modal */}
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
      {/* Placements 2–4: Isolated display slots below private image library */}
      <AdsterraSlot placement="in-content" slotId="images-mid" isolated />
      <AdsterraSlot placement="native" slotId="images-native" isolated />
      <AdsterraSlot placement="horizontal" slotId="images-bottom" isolated />
    </div>
  );
}
