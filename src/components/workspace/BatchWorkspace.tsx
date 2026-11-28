'use client';

import { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import { AlertTriangle, Archive, Download, Plus, Trash2, Upload, XCircle } from 'lucide-react';
import { getDictionary } from '@/lib/i18n/dictionaries';
import type { LocalizedToolView, OutputFormat, ResizeMode } from '@/lib/tools/types';
import {
  createDefaultTransformSettings,
  inspectAndDecodeFile,
  PipelineError,
  processImageExport,
  releaseDecodedSource,
  type ProcessResult,
} from '@/lib/image/pipeline';
import {
  detectSignature,
  extensionForOutputFormat,
  formatBytesDecimal,
  resolveUniqueBatchFilename,
} from '@/lib/image/signatures';
import { inspectHeicFrameCountLocally } from '@/lib/image/codecs';

interface BatchItem {
  id: string;
  file: File;
  status: 'pending' | 'processing' | 'done' | 'error' | 'cancelled';
  errorMessage?: string;
  result?: ProcessResult;
  uniqueDownloadName?: string;
  frameCount?: number;
  isMultiFrame?: boolean;
}

interface BatchWorkspaceProps {
  tool: LocalizedToolView;
}

async function detectBatchFileFrameCount(file: File): Promise<number> {
  try {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const sig = detectSignature(bytes);
    if (!sig.valid) return 1;
    if (sig.frameCount > 1) return sig.frameCount;
    if (sig.format === 'heic') {
      const count = await inspectHeicFrameCountLocally(bytes);
      return Math.max(1, count);
    }
    return 1;
  } catch {
    return 1;
  }
}

export function BatchWorkspace({ tool }: BatchWorkspaceProps) {
  const dict = getDictionary(tool.locale);
  const w = dict.workspace;
  const action = tool.defaults.batchAction ?? 'convert';

  const [items, setItems] = useState<BatchItem[]>([]);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>(
    tool.defaults.outputFormat ?? 'image/webp'
  );
  const [quality, setQuality] = useState<number>(tool.defaults.quality ?? 80);
  const [pngColors, setPngColors] = useState<number>(tool.defaults.pngColors ?? 128);
  const [backgroundColor, setBackgroundColor] = useState<string>(
    tool.defaults.backgroundColor ?? '#ffffff'
  );
  const [resizeMode, setResizeMode] = useState<ResizeMode>(tool.defaults.resizeMode ?? 'fit');
  const [width, setWidth] = useState<number>(tool.defaults.width ?? 1200);
  const [height, setHeight] = useState<number>(tool.defaults.height ?? 1200);
  const [percentage, setPercentage] = useState<number>(tool.defaults.percentage ?? 50);
  const [allowUpscale, setAllowUpscale] = useState<boolean>(tool.defaults.allowUpscale ?? false);

  const [isRunning, setIsRunning] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [multiFrameConfirmed, setMultiFrameConfirmed] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const itemsRef = useRef<BatchItem[]>(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      for (const item of itemsRef.current) {
        if (item.result?.url) {
          URL.revokeObjectURL(item.result.url);
        }
      }
    };
  }, []);

  const addFiles = (fileList: FileList | File[]) => {
    const arr = Array.from(fileList);
    if (arr.length === 0) return;
    const added: BatchItem[] = arr.map((file, idx) => ({
      id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
      file,
      status: 'pending',
    }));
    setItems((prev) => [...prev, ...added]);
    setMultiFrameConfirmed(false);
    setStatusMessage('');

    // Inspect multi-frame GIF / multi-image HEIC files proactively before flattening
    for (const entry of added) {
      void detectBatchFileFrameCount(entry.file).then((frameCount) => {
        if (frameCount > 1) {
          setItems((prev) =>
            prev.map((it) =>
              it.id === entry.id ? { ...it, frameCount, isMultiFrame: true } : it
            )
          );
        }
      });
    }
  };

  const removeItem = (id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target?.result?.url) {
        URL.revokeObjectURL(target.result.url);
      }
      return prev.filter((i) => i.id !== id);
    });
  };

  const removeMultiFrameItems = () => {
    setItems((prev) => {
      for (const it of prev) {
        if (it.isMultiFrame && it.result?.url) {
          URL.revokeObjectURL(it.result.url);
        }
      }
      return prev.filter((i) => !i.isMultiFrame);
    });
    setMultiFrameConfirmed(false);
  };

  const clearAll = () => {
    abortRef.current?.abort();
    for (const item of items) {
      if (item.result?.url) URL.revokeObjectURL(item.result.url);
    }
    setItems([]);
    setIsRunning(false);
    setMultiFrameConfirmed(false);
    setStatusMessage('');
  };

  const cancelRemaining = () => {
    abortRef.current?.abort();
    setStatusMessage(w.errorCancelled);
  };

  const formatErrorMessage = (err: unknown): string => {
    if (err instanceof PipelineError) {
      switch (err.code) {
        case 'ZERO_BYTE':
          return w.errorZeroByte;
        case 'FILE_TOO_LARGE':
          return w.errorFileSizeLimit;
        case 'PIXEL_LIMIT':
          return w.errorPixelLimit
            .replace('{w}', String(err.details?.w ?? '?'))
            .replace('{h}', String(err.details?.h ?? '?'));
        case 'SVG_BLOCKED':
          return w.errorSvgBlocked.replace('{reason}', String(err.details?.reason ?? 'unsafe'));
        case 'UNSUPPORTED':
          return w.errorUnsupported.replace('{sig}', String(err.details?.sig ?? 'unknown'));
        case 'ENCODER_UNAVAILABLE':
          return w.errorEncoderUnavailable.replace('{format}', String(err.details?.format ?? outputFormat));
        case 'CANCELLED':
          return w.errorCancelled;
        default:
          return w.errorCorrupt;
      }
    }
    return w.errorCorrupt;
  };

  const runBatchItems = async (targetItems: BatchItem[]) => {
    if (targetItems.length === 0 || isRunning) return;
    setIsRunning(true);
    setStatusMessage('');
    const controller = new AbortController();
    abortRef.current = controller;

    // Reset previous results on pending/re-run items while preserving unique naming registry
    const ext = extensionForOutputFormat(outputFormat);
    const usedNames = new Set<string>();
    const snapshot = targetItems.map((item) => {
      if (item.result?.url) URL.revokeObjectURL(item.result.url);
      const uniqueDownloadName = resolveUniqueBatchFilename(item.file.name, ext, usedNames);
      return {
        ...item,
        status: 'pending' as const,
        errorMessage: undefined,
        result: undefined,
        uniqueDownloadName,
      };
    });
    setItems(snapshot);

    // Bounded concurrency = 2 to protect browser memory
    const CONCURRENCY = 2;
    let cursor = 0;

    const worker = async () => {
      while (cursor < snapshot.length) {
        const index = cursor++;
        const current = snapshot[index];
        if (controller.signal.aborted) {
          setItems((prev) =>
            prev.map((it) => (it.id === current.id ? { ...it, status: 'cancelled' } : it))
          );
          continue;
        }

        setItems((prev) =>
          prev.map((it) => (it.id === current.id ? { ...it, status: 'processing' } : it))
        );

        let decoded = null;
        try {
          decoded = await inspectAndDecodeFile(current.file, { signal: controller.signal });
          const settings = createDefaultTransformSettings(
            decoded.width,
            decoded.height,
            outputFormat
          );
          settings.quality = quality;
          settings.pngColors = pngColors;
          settings.backgroundColor = backgroundColor;
          if (action === 'resize') {
            settings.enableResize = true;
            settings.resizeMode = resizeMode;
            settings.width = width;
            settings.height = height;
            settings.percentage = percentage;
            settings.allowUpscale = allowUpscale;
          }

          const res = await processImageExport(decoded, settings, controller.signal);
          const renamed: ProcessResult = {
            ...res,
            fileName: current.uniqueDownloadName || res.fileName,
          };

          setItems((prev) =>
            prev.map((it) =>
              it.id === current.id
                ? { ...it, status: 'done', result: renamed, errorMessage: undefined }
                : it
            )
          );
        } catch (err) {
          const isAbort = err instanceof PipelineError && err.code === 'CANCELLED';
          setItems((prev) =>
            prev.map((it) =>
              it.id === current.id
                ? {
                    ...it,
                    status: isAbort ? 'cancelled' : 'error',
                    errorMessage: isAbort ? undefined : formatErrorMessage(err),
                  }
                : it
            )
          );
        } finally {
          releaseDecodedSource(decoded);
        }
      }
    };

    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, snapshot.length) }, () => worker()));
    setIsRunning(false);
  };

  const multiFrameItems = items.filter((it) => it.isMultiFrame);
  const needsMultiFrameConfirm = multiFrameItems.length > 0 && !multiFrameConfirmed;

  const startBatch = async () => {
    if (needsMultiFrameConfirm) return;
    await runBatchItems(items);
  };

  const skipMultiFrameAndRun = async () => {
    const remaining = items.filter((it) => !it.isMultiFrame);
    for (const it of items) {
      if (it.isMultiFrame && it.result?.url) {
        URL.revokeObjectURL(it.result.url);
      }
    }
    setItems(remaining);
    setMultiFrameConfirmed(true);
    if (remaining.length > 0) {
      await runBatchItems(remaining);
    }
  };

  const downloadZip = async () => {
    const succeeded = items.filter((it) => it.status === 'done' && it.result);
    if (succeeded.length === 0) return;
    setIsZipping(true);
    try {
      const zip = new JSZip();
      const usedNames = new Set<string>();
      for (const item of succeeded) {
        const res = item.result!;
        const ext = extensionForOutputFormat(res.outputFormat);
        const safeEntryName = resolveUniqueBatchFilename(res.fileName, ext, usedNames);
        zip.file(safeEntryName, res.blob);
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `zunifyimage-${tool.slug}-${succeeded.length}-files.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } finally {
      setIsZipping(false);
    }
  };

  const doneCount = items.filter((i) => i.status === 'done').length;
  const failedCount = items.filter((i) => i.status === 'error').length;
  const pendingCount = items.filter((i) => i.status === 'pending' || i.status === 'processing').length;

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* Left column: Queue & drop zone */}
      <div className="space-y-4 lg:col-span-7">
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (e.dataTransfer.files.length > 0) addFiles(e.dataTransfer.files);
          }}
          className="rounded-xl border-2 border-dashed border-slate-300 bg-white p-6 text-center dark:border-slate-700 dark:bg-slate-900"
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={tool.acceptAttr}
            aria-label={w.selectFiles}
            onChange={(e) => {
              if (e.target.files) addFiles(e.target.files);
              e.target.value = '';
            }}
            className="sr-only"
            id="batch-file-input"
          />
          <Upload className="mx-auto h-7 w-7 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <p className="mt-2 text-base font-semibold text-slate-900 dark:text-slate-100">
            {w.dropTitle}
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {w.testedLimitsLabel}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <label
              htmlFor="batch-file-input"
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{items.length > 0 ? w.batchAddMore : w.selectFiles}</span>
            </label>
            {items.length > 0 && !isRunning && (
              <button
                type="button"
                onClick={clearAll}
                className="inline-flex h-10 items-center rounded-md border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {w.clearWorkspace}
              </button>
            )}
          </div>
        </div>

        {/* Multi-frame GIF / HEIC explicit warning before flattening */}
        {needsMultiFrameConfirm && (
          <div
            role="alert"
            data-testid="batch-multiframe-warning"
            className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 space-y-3 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-100"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold">
                  {w.batchMultiFrameTitle.replace('{count}', String(multiFrameItems.length))}
                </p>
                <p className="text-xs leading-relaxed">{w.batchMultiFrameBody}</p>
              </div>
            </div>
            <ul className="space-y-0.5 pl-6 text-xs font-mono">
              {multiFrameItems.map((mf) => (
                <li key={mf.id}>
                  • {mf.file.name} ({mf.frameCount} frames)
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                data-testid="batch-multiframe-continue"
                onClick={() => setMultiFrameConfirmed(true)}
                className="inline-flex h-9 items-center rounded-md bg-amber-700 px-3 text-xs font-semibold text-white hover:bg-amber-800"
              >
                {w.batchMultiFrameContinue}
              </button>
              {items.length > multiFrameItems.length && (
                <button
                  type="button"
                  data-testid="batch-multiframe-skip"
                  onClick={() => void skipMultiFrameAndRun()}
                  className="inline-flex h-9 items-center rounded-md border border-amber-400 bg-white px-3 text-xs font-semibold text-amber-950 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-100"
                >
                  {w.batchMultiFrameSkip}
                </button>
              )}
              <button
                type="button"
                data-testid="batch-multiframe-remove"
                onClick={removeMultiFrameItems}
                className="inline-flex h-9 items-center rounded-md border border-amber-400 bg-white px-3 text-xs font-semibold text-amber-950 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-100"
              >
                {w.batchMultiFrameRemove}
              </button>
            </div>
          </div>
        )}

        {/* File queue table */}
        {items.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {w.batchQueueTitle} ({items.length})
              </h2>
              <p className="text-xs text-slate-600 tabular-nums dark:text-slate-400">
                {w.batchSummary
                  .replace('{done}', String(doneCount))
                  .replace('{failed}', String(failedCount))
                  .replace('{pending}', String(pendingCount))}
              </p>
            </div>
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {items.map((item) => (
                <li
                  key={item.id}
                  data-testid={`batch-item-${item.status}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                      {item.result?.fileName || item.file.name}
                      {item.isMultiFrame && (
                        <span className="ml-2 font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                          [{item.frameCount}f]
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 tabular-nums dark:text-slate-400">
                      <span>{formatBytesDecimal(item.file.size)}</span>
                      {item.result && (
                        <>
                          <span> → </span>
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            {formatBytesDecimal(item.result.outputBytes)}
                          </span>
                          <span> · {item.result.width}×{item.result.height}</span>
                        </>
                      )}
                      {item.errorMessage && (
                        <span className="ml-2 font-medium text-rose-700 dark:text-rose-400">
                          {item.errorMessage}
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {item.status === 'pending' && w.batchStatusPending}
                      {item.status === 'processing' && w.batchStatusProcessing}
                      {item.status === 'done' && w.batchStatusDone}
                      {item.status === 'error' && w.batchStatusError}
                      {item.status === 'cancelled' && w.batchStatusCancelled}
                    </span>
                    {item.status === 'done' && item.result && (
                      <a
                        href={item.result.url}
                        download={item.result.fileName}
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{w.downloadSingle}</span>
                      </a>
                    )}
                    {!isRunning && (
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={`${w.batchRemove} ${item.file.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-rose-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Right column: Batch controls & download */}
      <div className="space-y-5 lg:col-span-5">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <label
              htmlFor="batch-output-format"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              {w.outputFormatLabel}
            </label>
            <select
              id="batch-output-format"
              value={outputFormat}
              onChange={(e) => setOutputFormat(e.target.value as OutputFormat)}
              className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="image/jpeg">JPEG (.jpg)</option>
              <option value="image/png">PNG (.png)</option>
              <option value="image/webp">WebP (.webp)</option>
              <option value="image/avif">AVIF (.avif — local WASM)</option>
              <option value="image/bmp">BMP (.bmp)</option>
            </select>
          </div>

          {(outputFormat === 'image/jpeg' ||
            outputFormat === 'image/webp' ||
            outputFormat === 'image/avif') && (
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <label htmlFor="batch-quality">{w.qualityLabel}</label>
                <span className="font-mono tabular-nums">{quality}%</span>
              </div>
              <input
                id="batch-quality"
                type="range"
                min={20}
                max={98}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="mt-1.5 w-full accent-sky-600"
              />
            </div>
          )}

          {outputFormat === 'image/png' && (
            <div>
              <label
                htmlFor="batch-png-colors"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {w.pngColorsLabel}
              </label>
              <select
                id="batch-png-colors"
                value={pngColors}
                onChange={(e) => setPngColors(Number(e.target.value))}
                className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value={0}>{w.pngLossless}</option>
                <option value={256}>256 colors (quantized)</option>
                <option value={128}>128 colors (smaller)</option>
                <option value={64}>64 colors (compact)</option>
              </select>
            </div>
          )}

          {(outputFormat === 'image/jpeg' || outputFormat === 'image/bmp') && (
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="batch-bg-color"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {w.backgroundColorLabel}
              </label>
              <input
                id="batch-bg-color"
                type="color"
                value={backgroundColor}
                onChange={(e) => setBackgroundColor(e.target.value)}
                className="h-9 w-14 cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-700"
              />
            </div>
          )}

          {action === 'resize' && (
            <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div>
                <label
                  htmlFor="batch-resize-mode"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {w.resizeModeLabel}
                </label>
                <select
                  id="batch-resize-mode"
                  value={resizeMode}
                  onChange={(e) => setResizeMode(e.target.value as ResizeMode)}
                  className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="fit">{w.resizeModes.fit}</option>
                  <option value="exact">{w.resizeModes.exact}</option>
                  <option value="percentage">{w.resizeModes.percentage}</option>
                  <option value="fill">{w.resizeModes.fill}</option>
                  <option value="pad">{w.resizeModes.pad}</option>
                </select>
              </div>

              {resizeMode === 'percentage' ? (
                <div>
                  <label
                    htmlFor="batch-percentage"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {w.percentageLabel}
                  </label>
                  <input
                    id="batch-percentage"
                    type="number"
                    min={5}
                    max={400}
                    value={percentage}
                    onChange={(e) => setPercentage(Math.max(5, Number(e.target.value) || 50))}
                    className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-mono tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="batch-width"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {w.widthLabel}
                    </label>
                    <input
                      id="batch-width"
                      type="number"
                      min={16}
                      max={8000}
                      value={width}
                      onChange={(e) => setWidth(Math.max(16, Number(e.target.value) || 800))}
                      className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-mono tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="batch-height"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {w.heightLabel}
                    </label>
                    <input
                      id="batch-height"
                      type="number"
                      min={16}
                      max={8000}
                      value={height}
                      onChange={(e) => setHeight(Math.max(16, Number(e.target.value) || 800))}
                      className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-mono tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={allowUpscale}
                  onChange={(e) => setAllowUpscale(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-sky-600"
                />
                <span>{w.allowUpscale}</span>
              </label>
            </div>
          )}

          <p className="text-xs text-slate-500 dark:text-slate-400">{w.kbConvention}</p>

          {statusMessage && (
            <p role="status" aria-live="polite" className="text-xs font-medium text-amber-700 dark:text-amber-400">
              {statusMessage}
            </p>
          )}

          <div className="flex flex-col gap-2.5 pt-2">
            {!isRunning ? (
              <button
                type="button"
                disabled={items.length === 0 || needsMultiFrameConfirm}
                onClick={() => void startBatch()}
                data-testid="batch-start-button"
                className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
              >
                {w.batchStart}
              </button>
            ) : (
              <button
                type="button"
                onClick={cancelRemaining}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-rose-700 px-4 text-sm font-semibold text-white hover:bg-rose-800"
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                <span>{w.batchCancelRemaining}</span>
              </button>
            )}

            {doneCount > 0 && (
              <button
                type="button"
                disabled={isZipping}
                onClick={() => void downloadZip()}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-emerald-700 bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 dark:border-emerald-500 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
              >
                <Archive className="h-4 w-4" aria-hidden="true" />
                <span>{w.downloadZip.replace('{count}', String(doneCount))}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
