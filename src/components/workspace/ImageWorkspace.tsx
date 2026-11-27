'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FlipHorizontal,
  FlipVertical,
  Grid,
  Pipette,
  Redo2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Undo2,
  Upload,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getDictionary } from '@/lib/i18n/dictionaries';
import type { LocalizedToolView, OutputFormat, ResizeMode } from '@/lib/tools/types';
import {
  createDefaultTransformSettings,
  inspectAndDecodeFile,
  PipelineError,
  processImageExport,
  releaseDecodedSource,
  renderTransformedCanvas,
  type DecodedSourceImage,
  type ProcessResult,
  type TransformSettings,
} from '@/lib/image/pipeline';
import { formatBytesDecimal } from '@/lib/image/signatures';
import {
  clampCropRect,
  createCenteredAspectCrop,
  extractDominantColors,
  rgbToHex,
  type PaletteSwatch,
  type Rect,
  type WatermarkAnchor,
} from '@/lib/image/geometry';
import { getToolBySlug, localizeTool } from '@/lib/tools/registry';
import { CropOverlay } from './CropOverlay';
import { BatchWorkspace } from './BatchWorkspace';
import { PhotoEditorWorkspace } from './PhotoEditorWorkspace';

interface ImageWorkspaceProps {
  tool: LocalizedToolView;
}

const ANCHOR_OPTIONS: WatermarkAnchor[] = [
  'top-left',
  'top-center',
  'top-right',
  'middle-left',
  'center',
  'middle-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
];

function inferDefaultOutputFormat(
  tool: LocalizedToolView,
  sourceMime?: string
): OutputFormat {
  if (tool.defaults.outputFormat) return tool.defaults.outputFormat;
  if (
    sourceMime === 'image/jpeg' ||
    sourceMime === 'image/png' ||
    sourceMime === 'image/webp' ||
    sourceMime === 'image/avif' ||
    sourceMime === 'image/bmp'
  ) {
    return sourceMime;
  }
  return 'image/png';
}

function buildInitialSettings(
  tool: LocalizedToolView,
  srcW: number,
  srcH: number,
  sourceMime?: string
): TransformSettings {
  const outFmt = inferDefaultOutputFormat(tool, sourceMime);
  const base = createDefaultTransformSettings(srcW, srcH, outFmt);
  const d = tool.defaults;

  base.quality = d.quality ?? base.quality;
  base.pngColors = d.pngColors ?? base.pngColors;
  base.backgroundColor = d.backgroundColor ?? base.backgroundColor;
  base.transparentBackground = d.transparentBackground ?? base.transparentBackground;
  base.targetSizeKB = d.targetSizeKB;
  base.resizeMode = d.resizeMode ?? 'exact';
  base.enableResize = tool.workspace === 'resize';
  base.width = d.width ?? srcW;
  base.height = d.height ?? srcH;
  base.percentage = d.percentage ?? 100;
  base.allowUpscale = d.allowUpscale ?? false;
  base.rotateDegrees = d.rotateDegrees ?? 0;
  base.flipH = d.flipH ?? false;
  base.flipV = d.flipV ?? false;
  base.padTop = d.padTop ?? 0;
  base.padRight = d.padRight ?? 0;
  base.padBottom = d.padBottom ?? 0;
  base.padLeft = d.padLeft ?? 0;
  base.brightness = d.brightness ?? 100;
  base.contrast = d.contrast ?? 100;
  base.saturation = d.saturation ?? 100;
  base.grayscale = d.grayscale ?? 0;
  base.sepia = d.sepia ?? 0;
  base.blur = d.blur ?? 0;
  base.sharpen = d.sharpen ?? 0;
  base.cornerRadius = d.cornerRadius ?? 0;
  base.verifyMetadataRemoval = tool.workspace === 'metadata-remove';

  if (tool.workspace === 'crop') {
    base.cropRect = createCenteredAspectCrop(srcW, srcH, d.aspectRatio ?? null);
  }
  if (tool.workspace === 'watermark-text') {
    base.watermarkText = 'ZunifyImage';
  }
  return base;
}

export function ImageWorkspace({ tool }: ImageWorkspaceProps) {
  if (tool.workspace === 'batch') {
    return <BatchWorkspace tool={tool} />;
  }

  if (tool.workspace === 'photo-editor') {
    return <PhotoEditorWorkspace tool={tool} />;
  }

  return <SingleImageWorkspace tool={tool} />;
}

function SingleImageWorkspace({ tool }: ImageWorkspaceProps) {
  const dict = getDictionary(tool.locale);
  const w = dict.workspace;

  const [source, setSource] = useState<DecodedSourceImage | null>(null);
  const [settings, setSettings] = useState<TransformSettings>(() =>
    buildInitialSettings(tool, 1200, 800)
  );
  const [history, setHistory] = useState<TransformSettings[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [lockAspect, setLockAspect] = useState<boolean>(true);
  const [cropAspect, setCropAspect] = useState<number | null>(tool.defaults.aspectRatio ?? null);

  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [animatedPendingConfirm, setAnimatedPendingConfirm] = useState(false);

  const [previewTab, setPreviewTab] = useState<'preview' | 'compare'>('preview');
  const [compareSplit, setCompareSplit] = useState<number>(50);
  const [zoom100, setZoom100] = useState(false);
  const [showCheckerboard, setShowCheckerboard] = useState(true);
  const [handoffFile, setHandoffFile] = useState<File | null>(null);

  const editorToolView = useMemo(() => {
    const def = getToolBySlug('image-editor');
    return def ? localizeTool(def, tool.locale) : tool;
  }, [tool]);
  const [livePreviewUrl, setLivePreviewUrl] = useState<string | null>(null);
  const [result, setResult] = useState<ProcessResult | null>(null);

  // Color picker & palette state
  const [pickedColor, setPickedColor] = useState<{ hex: string; rgb: string; x: number; y: number } | null>(null);
  const [recentColors, setRecentColors] = useState<Array<{ hex: string; rgb: string }>>([]);
  const [palette, setPalette] = useState<PaletteSwatch[]>([]);
  const [copiedValue, setCopiedValue] = useState<string | null>(null);

  // Watermark image overlay state
  const [overlayFileName, setOverlayFileName] = useState<string | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const overlayInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const runIdRef = useRef<number>(0);
  const sourceRef = useRef<DecodedSourceImage | null>(null);
  const resultRef = useRef<ProcessResult | null>(null);
  const livePreviewRef = useRef<string | null>(null);

  useEffect(() => {
    sourceRef.current = source;
    resultRef.current = result;
    livePreviewRef.current = livePreviewUrl;
  }, [source, result, livePreviewUrl]);

  // Cleanup memory & object URLs on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      releaseDecodedSource(sourceRef.current);
      if (resultRef.current?.url) URL.revokeObjectURL(resultRef.current.url);
      if (livePreviewRef.current) URL.revokeObjectURL(livePreviewRef.current);
      if (overlayCanvasRef.current) {
        overlayCanvasRef.current.width = 0;
        overlayCanvasRef.current.height = 0;
      }
    };
  }, []);

  const formatPipelineError = useCallback(
    (err: unknown): string => {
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
            return w.errorEncoderUnavailable.replace(
              '{format}',
              String(err.details?.format ?? settings.outputFormat)
            );
          case 'CANCELLED':
            return w.errorCancelled;
          default:
            return w.errorCorrupt;
        }
      }
      return w.errorCorrupt;
    },
    [settings.outputFormat, w]
  );

  const updateSettings = useCallback(
    (updater: (prev: TransformSettings) => TransformSettings, recordHistory = true) => {
      setSettings((prev) => {
        const next = updater(prev);
        if (recordHistory) {
          setHistory((h) => {
            const sliced = h.slice(0, historyIndex + 1);
            const updated = [...sliced, next].slice(-30);
            setHistoryIndex(updated.length - 1);
            return updated;
          });
        }
        return next;
      });
    },
    [historyIndex]
  );

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex >= 0 && historyIndex < history.length - 1;

  const handleUndo = () => {
    if (!canUndo) return;
    const nextIdx = historyIndex - 1;
    setHistoryIndex(nextIdx);
    setSettings(history[nextIdx]);
  };

  const handleRedo = () => {
    if (!canRedo) return;
    const nextIdx = historyIndex + 1;
    setHistoryIndex(nextIdx);
    setSettings(history[nextIdx]);
  };

  const handleResetSettings = () => {
    if (!source) return;
    const fresh = buildInitialSettings(tool, source.width, source.height, source.signature.mime);
    fresh.watermarkOverlayCanvas = overlayCanvasRef.current;
    setSettings(fresh);
    setHistory([fresh]);
    setHistoryIndex(0);
    setCropAspect(tool.defaults.aspectRatio ?? null);
    if (result?.url) URL.revokeObjectURL(result.url);
    setResult(null);
  };

  const handleClearWorkspace = () => {
    abortRef.current?.abort();
    runIdRef.current += 1;
    releaseDecodedSource(sourceRef.current);
    if (resultRef.current?.url) URL.revokeObjectURL(resultRef.current.url);
    if (livePreviewRef.current) URL.revokeObjectURL(livePreviewRef.current);
    setSource(null);
    setResult(null);
    setLivePreviewUrl(null);
    setErrorMessage(null);
    setIsLoadingFile(false);
    setIsProcessing(false);
    setAnimatedPendingConfirm(false);
    setPickedColor(null);
    setRecentColors([]);
    setPalette([]);
    setHistory([]);
    setHistoryIndex(-1);
  };

  const loadSelectedFile = useCallback(
    async (file: File, frameIndex = 0) => {
      // Cancel any in-flight decode or export so stale results cannot appear under the new file
      abortRef.current?.abort();
      const myRunId = ++runIdRef.current;
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoadingFile(true);
      setIsProcessing(false);
      setErrorMessage(null);
      setAnimatedPendingConfirm(false);
      if (resultRef.current?.url) {
        URL.revokeObjectURL(resultRef.current.url);
        setResult(null);
      }

      try {
        const decoded = await inspectAndDecodeFile(file, {
          frameIndex,
          signal: controller.signal,
        });

        if (myRunId !== runIdRef.current || controller.signal.aborted) {
          releaseDecodedSource(decoded);
          return;
        }

        releaseDecodedSource(sourceRef.current);
        setSource(decoded);

        const initial = buildInitialSettings(tool, decoded.width, decoded.height, decoded.signature.mime);
        initial.watermarkOverlayCanvas = overlayCanvasRef.current;
        setSettings(initial);
        setHistory([initial]);
        setHistoryIndex(0);
        setCropAspect(tool.defaults.aspectRatio ?? null);

        if (decoded.signature.isAnimated) {
          setAnimatedPendingConfirm(true);
        }

        // Compute palette automatically for palette extractor (and initial center sample for color picker)
        if (tool.workspace === 'palette' || tool.workspace === 'color-picker') {
          const ctx = decoded.canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            const imgData = ctx.getImageData(0, 0, decoded.width, decoded.height);
            if (tool.workspace === 'palette') {
              setPalette(extractDominantColors(imgData.data, 8));
            }
            if (tool.workspace === 'color-picker') {
              const cx = Math.floor(decoded.width / 2);
              const cy = Math.floor(decoded.height / 2);
              const idx = (cy * decoded.width + cx) * 4;
              const r = imgData.data[idx];
              const g = imgData.data[idx + 1];
              const b = imgData.data[idx + 2];
              setPickedColor({ hex: rgbToHex(r, g, b), rgb: `rgb(${r}, ${g}, ${b})`, x: cx, y: cy });
            }
          }
        }
      } catch (err) {
        if (myRunId !== runIdRef.current) return;
        setErrorMessage(formatPipelineError(err));
      } finally {
        if (myRunId === runIdRef.current) {
          setIsLoadingFile(false);
        }
      }
    },
    [formatPipelineError, tool]
  );

  // Clipboard image paste support
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void loadSelectedFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [loadSelectedFile]);

  // Live reduced-resolution interactive preview whenever source or settings change
  useEffect(() => {
    if (!source || tool.workspace === 'crop' || tool.workspace === 'color-picker') {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      try {
        const { canvas } = renderTransformedCanvas(source.canvas, settings, {
          maxPreviewDim: 1200,
        });
        // If exporting to JPEG/BMP, show matte fill in preview so user sees transparency flattening live!
        let displayCanvas = canvas;
        if (settings.outputFormat === 'image/jpeg' || settings.outputFormat === 'image/bmp') {
          const flat = document.createElement('canvas');
          flat.width = canvas.width;
          flat.height = canvas.height;
          const fCtx = flat.getContext('2d')!;
          fCtx.fillStyle = settings.backgroundColor || '#ffffff';
          fCtx.fillRect(0, 0, flat.width, flat.height);
          fCtx.drawImage(canvas, 0, 0);
          canvas.width = 0;
          canvas.height = 0;
          displayCanvas = flat;
        }

        displayCanvas.toBlob(
          (blob) => {
            displayCanvas.width = 0;
            displayCanvas.height = 0;
            if (cancelled || !blob) return;
            const nextUrl = URL.createObjectURL(blob);
            setLivePreviewUrl((prev) => {
              if (prev) URL.revokeObjectURL(prev);
              return nextUrl;
            });
          },
          'image/png'
        );
      } catch {
        // ignore transient preview errors
      }
    }, 60);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [source, settings, tool.workspace]);

  const handleRunExport = async () => {
    if (!source || isProcessing) return;
    if (animatedPendingConfirm) return;

    abortRef.current?.abort();
    const myRunId = ++runIdRef.current;
    const controller = new AbortController();
    abortRef.current = controller;

    setIsProcessing(true);
    setErrorMessage(null);

    try {
      const processed = await processImageExport(source, settings, controller.signal);
      if (myRunId !== runIdRef.current || controller.signal.aborted) {
        URL.revokeObjectURL(processed.url);
        return;
      }
      setResult((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return processed;
      });
    } catch (err) {
      if (myRunId !== runIdRef.current) return;
      setErrorMessage(formatPipelineError(err));
    } finally {
      if (myRunId === runIdRef.current) {
        setIsProcessing(false);
      }
    }
  };

  const handleCancelProcessing = () => {
    abortRef.current?.abort();
    runIdRef.current += 1;
    setIsProcessing(false);
    setErrorMessage(w.errorCancelled);
  };

  const handleSelectWatermarkOverlay = async (file: File) => {
    try {
      const decoded = await inspectAndDecodeFile(file);
      if (overlayCanvasRef.current) {
        overlayCanvasRef.current.width = 0;
        overlayCanvasRef.current.height = 0;
      }
      // Clone canvas so releasing decoded doesn't clear overlay
      const copy = document.createElement('canvas');
      copy.width = decoded.width;
      copy.height = decoded.height;
      copy.getContext('2d')!.drawImage(decoded.canvas, 0, 0);
      releaseDecodedSource(decoded);

      overlayCanvasRef.current = copy;
      setOverlayFileName(file.name);
      updateSettings((prev) => ({ ...prev, watermarkOverlayCanvas: copy }));
    } catch (err) {
      setErrorMessage(formatPipelineError(err));
    }
  };

  const handleSamplePixel = (e: React.MouseEvent<HTMLImageElement>) => {
    if (!source || tool.workspace !== 'color-picker') return;
    const img = e.currentTarget;
    const rect = img.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    const px = Math.max(0, Math.min(source.width - 1, Math.floor(rx * source.width)));
    const py = Math.max(0, Math.min(source.height - 1, Math.floor(ry * source.height)));
    const ctx = source.canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const pixel = ctx.getImageData(px, py, 1, 1).data;
    const hex = rgbToHex(pixel[0], pixel[1], pixel[2]);
    const rgb = `rgb(${pixel[0]}, ${pixel[1]}, ${pixel[2]})`;
    setPickedColor({ hex, rgb, x: px, y: py });
    setRecentColors((prev) => {
      const filtered = prev.filter((item) => item.hex !== hex);
      return [{ hex, rgb }, ...filtered].slice(0, 8);
    });
  };

  const copyText = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedValue(val);
      window.setTimeout(() => setCopiedValue(null), 1600);
    } catch {
      // ignore clipboard errors in restricted contexts
    }
  };

  const sizeDelta = useMemo(() => {
    if (!result || result.inputBytes <= 0) return null;
    const diff = result.outputBytes - result.inputBytes;
    const pct = Math.round((Math.abs(diff) / result.inputBytes) * 1000) / 10;
    return { diff, pct };
  }, [result]);

  const isInspectOnly =
    tool.workspace === 'color-picker' ||
    tool.workspace === 'palette' ||
    tool.workspace === 'metadata-inspect';

  const activePreviewSrc = result?.url || livePreviewUrl || source?.previewUrl || '';

  if (handoffFile) {
    return (
      <PhotoEditorWorkspace
        tool={editorToolView}
        initialFile={handoffFile}
        sourceToolName={tool.name}
        onExitHandoff={() => setHandoffFile(null)}
      />
    );
  }

  return (
    <div className="space-y-6" data-testid="image-workspace" data-workspace-kind={tool.workspace}>
      {/* Hidden file inputs */}
      <input
        ref={fileInputRef}
        id="workspace-file-input"
        type="file"
        accept={tool.acceptAttr}
        aria-label={w.selectFile}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void loadSelectedFile(f);
          e.target.value = '';
        }}
        className="sr-only"
      />
      <input
        ref={overlayInputRef}
        id="watermark-overlay-input"
        type="file"
        accept="image/png,image/webp,image/svg+xml,image/jpeg,.png,.webp,.svg,.jpg,.jpeg"
        aria-label={w.watermarkSelectLogo}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleSelectWatermarkOverlay(f);
          e.target.value = '';
        }}
        className="sr-only"
      />

      {/* Recoverable error region */}
      {errorMessage && (
        <div
          role="alert"
          aria-live="assertive"
          data-testid="workspace-error"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setErrorMessage(null);
              fileInputRef.current?.click();
            }}
            className="rounded-md border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-900 hover:bg-rose-100 dark:border-rose-700 dark:bg-rose-900 dark:text-rose-100"
          >
            {w.tryAnotherFile}
          </button>
        </div>
      )}

      {/* Empty drop zone when no file selected */}
      {!source ? (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) void loadSelectedFile(f);
          }}
          className="rounded-2xl border-2 border-dashed border-slate-300 bg-white px-6 py-12 text-center transition-colors hover:border-sky-600 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-sky-400"
        >
          <Upload className="mx-auto h-9 w-9 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-semibold text-slate-950 dark:text-white">
            {w.dropTitle}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            {w.dropHint}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{tool.acceptedInputs.map((f) => f.toUpperCase()).join(', ')}</span>
            <span aria-hidden="true"> · </span>
            <span>{w.testedLimitsLabel}</span>
          </p>
          <div className="mt-6 flex justify-center">
            <label
              htmlFor="workspace-file-input"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg bg-sky-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{isLoadingFile ? w.processing : w.selectFile}</span>
            </label>
          </div>
          <p className="mt-5 text-xs text-slate-500 dark:text-slate-400">
            {w.localOnlyNotice}
          </p>
        </div>
      ) : (
        /* Loaded workspace: Desktop 2-column split (Preview left, Controls right), Mobile vertical stack */
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          {/* LEFT: Preview & Inspection Stage */}
          <div className="space-y-4 lg:col-span-7">
            {/* Compact file toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-950 dark:text-white">
                  {source.file.name}
                </p>
                <p className="text-xs text-slate-600 font-mono tabular-nums dark:text-slate-400">
                  {source.signature.format.toUpperCase()} · {source.width}×{source.height} px ·{' '}
                  {formatBytesDecimal(source.file.size)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {!isInspectOnly && (
                  <>
                    <button
                      type="button"
                      onClick={handleUndo}
                      disabled={!canUndo}
                      aria-label={w.undo}
                      title={w.undo}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Undo2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={handleRedo}
                      disabled={!canRedo}
                      aria-label={w.redo}
                      title={w.redo}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Redo2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={handleResetSettings}
                      className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{w.resetSettings}</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-9 items-center rounded-md border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {w.replaceFile}
                </button>
                <button
                  type="button"
                  onClick={handleClearWorkspace}
                  aria-label={w.clearWorkspace}
                  className="inline-flex h-9 items-center gap-1 rounded-md border border-slate-200 px-2.5 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-950/50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{w.clearWorkspace}</span>
                </button>
              </div>
            </div>

            {/* Animated GIF/WebP explicit confirmation banner */}
            {animatedPendingConfirm && (
              <div
                role="alert"
                data-testid="animated-warning"
                className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-100"
              >
                <p className="font-semibold">
                  {w.animatedWarningTitle.replace('{frames}', String(source.frameCount))}
                </p>
                <p className="mt-1 text-xs leading-relaxed">{w.animatedWarningBody}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setAnimatedPendingConfirm(false)}
                    className="inline-flex h-9 items-center rounded-md bg-amber-700 px-3.5 text-xs font-semibold text-white hover:bg-amber-800"
                  >
                    {w.continueStillExport}
                  </button>
                  <button
                    type="button"
                    onClick={handleClearWorkspace}
                    className="inline-flex h-9 items-center rounded-md border border-amber-400 bg-white px-3.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-100"
                  >
                    {w.cancel}
                  </button>
                </div>
              </div>
            )}

            {/* Multi-image HEIC frame selector */}
            {source.signature.format === 'heic' && source.frameCount > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-950 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-100">
                <span>
                  {w.heicMultiFrameNotice.replace('{frames}', String(source.frameCount))}
                </span>
                <div className="flex items-center gap-2">
                  <label htmlFor="heic-frame-select" className="font-semibold">
                    {w.frameSelectLabel}
                  </label>
                  <select
                    id="heic-frame-select"
                    value={source.selectedFrameIndex}
                    onChange={(e) => void loadSelectedFile(source.file, Number(e.target.value))}
                    className="h-8 rounded border border-sky-300 bg-white px-2 text-xs text-slate-900 dark:border-sky-700 dark:bg-slate-900 dark:text-white"
                  >
                    {Array.from({ length: source.frameCount }, (_, i) => (
                      <option key={i} value={i}>
                        #{i + 1}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Preview view controls (Preview / Before-After / 100% Zoom / Transparency grid) */}
            <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2 dark:border-slate-800">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPreviewTab('preview')}
                    className={`h-8 rounded-md px-3 text-xs font-semibold ${
                      previewTab === 'preview'
                        ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {w.previewTab}
                  </button>
                  {!isInspectOnly && tool.workspace !== 'crop' && (
                    <button
                      type="button"
                      onClick={() => setPreviewTab('compare')}
                      className={`h-8 rounded-md px-3 text-xs font-semibold ${
                        previewTab === 'compare'
                          ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                          : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {w.compareTab}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {tool.workspace !== 'crop' && (
                    <button
                      type="button"
                      onClick={() => setZoom100((z) => !z)}
                      aria-pressed={zoom100}
                      className={`inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium ${
                        zoom100
                          ? 'border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-950 dark:text-sky-200'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {zoom100 ? (
                        <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{zoom100 ? w.zoomFit : w.zoom100}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowCheckerboard((c) => !c)}
                    aria-pressed={showCheckerboard}
                    className={`inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium ${
                      showCheckerboard
                        ? 'border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-950 dark:text-sky-200'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Grid className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">{w.checkerboard}</span>
                  </button>
                </div>
              </div>

              {/* Preview Stage */}
              <div
                className={`relative flex min-h-[280px] items-center justify-center p-4 ${
                  zoom100 ? 'max-h-[560px] overflow-auto' : 'overflow-hidden'
                } ${showCheckerboard ? 'bg-checkerboard' : 'bg-slate-100 dark:bg-slate-950'}`}
              >
                {tool.workspace === 'crop' && settings.cropRect ? (
                  <CropOverlay
                    imageSrc={source.previewUrl}
                    sourceWidth={source.width}
                    sourceHeight={source.height}
                    cropRect={settings.cropRect}
                    aspectRatio={cropAspect}
                    onChange={(nextRect) =>
                      updateSettings((prev) => ({ ...prev, cropRect: nextRect }), false)
                    }
                  />
                ) : previewTab === 'compare' && activePreviewSrc ? (
                  <div className="w-full space-y-3">
                    <div className="relative mx-auto w-fit max-w-full overflow-hidden rounded border border-slate-300 dark:border-slate-700">
                      <img
                        src={activePreviewSrc}
                        alt={w.afterLabel}
                        className={
                          zoom100
                            ? 'block max-w-none'
                            : 'block max-h-[480px] max-w-full object-contain'
                        }
                      />
                      <div
                        className="pointer-events-none absolute inset-0 overflow-hidden"
                        style={{ clipPath: `inset(0 ${100 - compareSplit}% 0 0)` }}
                      >
                        <img
                          src={source.previewUrl}
                          alt={w.beforeLabel}
                          className={
                            zoom100
                              ? 'block max-w-none'
                              : 'block h-full w-full object-contain'
                          }
                        />
                      </div>
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 w-0.5 bg-sky-500 shadow"
                        style={{ left: `${compareSplit}%` }}
                      />
                    </div>
                    <div className="flex items-center gap-3 px-2 text-xs text-slate-700 dark:text-slate-300">
                      <span>{w.beforeLabel}</span>
                      <input
                        type="range"
                        aria-label={w.compareTab}
                        min={0}
                        max={100}
                        value={compareSplit}
                        onChange={(e) => setCompareSplit(Number(e.target.value))}
                        className="flex-1 accent-sky-600"
                      />
                      <span>{w.afterLabel}</span>
                    </div>
                  </div>
                ) : (
                  <img
                    src={activePreviewSrc}
                    alt={tool.name}
                    onClick={handleSamplePixel}
                    data-testid="workspace-preview-image"
                    className={`${
                      tool.workspace === 'color-picker' ? 'cursor-crosshair' : ''
                    } ${
                      zoom100
                        ? 'block max-w-none'
                        : 'block max-h-[500px] max-w-full object-contain'
                    }`}
                  />
                )}
              </div>
            </div>

            {/* Output verification summary card */}
            {result && (
              <div
                data-testid="workspace-result-summary"
                className="rounded-xl border border-emerald-300 bg-emerald-50/70 p-4 space-y-3 dark:border-emerald-800 dark:bg-emerald-950/30"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-emerald-950 dark:text-emerald-200">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>{result.fileName}</span>
                  </div>
                  <span className="font-mono text-xs text-emerald-900 tabular-nums dark:text-emerald-300">
                    {result.detectedOutputSignature.format.toUpperCase()} · {result.width}×{result.height} px · {result.elapsedMs} ms
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                  <div>
                    <dt className="text-slate-600 dark:text-slate-400">{w.inputStats}</dt>
                    <dd className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatBytesDecimal(result.inputBytes)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-600 dark:text-slate-400">{w.outputStats}</dt>
                    <dd
                      data-testid="output-bytes"
                      className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100"
                    >
                      {formatBytesDecimal(result.outputBytes)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-600 dark:text-slate-400">{w.dimensions}</dt>
                    <dd
                      data-testid="output-dimensions"
                      className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100"
                    >
                      {result.width}×{result.height}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-600 dark:text-slate-400">{w.sizeChange}</dt>
                    <dd className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {sizeDelta
                        ? sizeDelta.diff < 0
                          ? `-${sizeDelta.pct}% (${w.smaller})`
                          : sizeDelta.diff > 0
                            ? `+${sizeDelta.pct}% (${w.larger})`
                            : `0% (${w.unchanged})`
                        : '—'}
                    </dd>
                  </div>
                </dl>

                {result.alreadyUnderTarget && settings.targetSizeKB && (
                  <p
                    data-testid="already-under-target-notice"
                    className="text-xs font-medium text-emerald-900 dark:text-emerald-200"
                  >
                    {w.alreadyUnderTarget
                      .replace('{current}', formatBytesDecimal(result.inputBytes))
                      .replace('{target}', `${settings.targetSizeKB} KB`)}
                  </p>
                )}

                {result.targetNotMet && settings.targetSizeKB && (
                  <p
                    data-testid="target-not-met-notice"
                    className="text-xs font-medium text-amber-900 dark:text-amber-200"
                  >
                    {w.targetNotMet
                      .replace('{target}', `${settings.targetSizeKB} KB`)
                      .replace('{achieved}', formatBytesDecimal(result.outputBytes))}
                  </p>
                )}

                {/* Metadata removal verification report */}
                {result.metadataVerification && (
                  <div
                    data-testid="metadata-removal-report"
                    className="border-t border-emerald-200 pt-3 space-y-2 dark:border-emerald-800"
                  >
                    <p className="text-xs font-semibold text-emerald-950 dark:text-emerald-200">
                      {w.metadataRemovedHeading} ({result.metadataVerification.removedFields.length})
                    </p>
                    {result.metadataVerification.removedFields.length > 0 ? (
                      <ul className="max-h-40 space-y-1 overflow-auto text-xs text-slate-800 dark:text-slate-200">
                        {result.metadataVerification.removedFields.map((field) => (
                          <li key={`${field.group}-${field.key}`} className="font-mono">
                            [{field.group}] {field.key}: {field.value}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-slate-700 dark:text-slate-300">
                        {w.metadataNoneFound}
                      </p>
                    )}
                    {result.metadataVerification.uninspectedNotes.length > 0 && (
                      <div className="pt-1">
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {w.metadataUninspectedHeading}
                        </p>
                        <ul className="mt-1 list-disc pl-4 text-xs text-slate-600 dark:text-slate-400">
                          {result.metadataVerification.uninspectedNotes.map((note, idx) => (
                            <li key={idx}>{note}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT: Tool Controls & Primary Download Action */}
          <div className="space-y-5 lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-5 dark:border-slate-800 dark:bg-slate-900">
              {/* --- COLOR PICKER PANEL --- */}
              {tool.workspace === 'color-picker' && (
                <div className="space-y-4">
                  <p className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <Pipette className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                    <span>{w.colorPickerHint}</span>
                  </p>
                  {pickedColor && (
                    <div className="space-y-3 rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                      <div className="flex items-center gap-3">
                        <div
                          className="h-12 w-12 rounded-md border border-slate-300 dark:border-slate-700"
                          style={{ backgroundColor: pickedColor.hex }}
                        />
                        <div className="font-mono text-sm">
                          <p className="font-bold text-slate-950 dark:text-white">{pickedColor.hex}</p>
                          <p className="text-xs text-slate-600 dark:text-slate-400">{pickedColor.rgb}</p>
                          <p className="text-[11px] text-slate-500">
                            px ({pickedColor.x}, {pickedColor.y})
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => void copyText(pickedColor.hex)}
                          className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          {copiedValue === pickedColor.hex ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>{copiedValue === pickedColor.hex ? w.copiedLabel : w.copyHex}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void copyText(pickedColor.rgb)}
                          className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          {copiedValue === pickedColor.rgb ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>{copiedValue === pickedColor.rgb ? w.copiedLabel : w.copyRgb}</span>
                        </button>
                      </div>
                    </div>
                  )}
                  {recentColors.length > 0 && (
                    <div className="grid grid-cols-4 gap-2">
                      {recentColors.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => void copyText(c.hex)}
                          className="flex flex-col items-center gap-1 rounded border border-slate-200 p-1.5 text-[11px] font-mono hover:border-sky-600 dark:border-slate-800"
                        >
                          <span className="h-6 w-full rounded-sm" style={{ backgroundColor: c.hex }} />
                          <span>{c.hex}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* --- PALETTE EXTRACTOR PANEL --- */}
              {tool.workspace === 'palette' && (
                <div className="space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {w.paletteHeading}
                  </h2>
                  <div className="space-y-2">
                    {palette.map((swatch) => (
                      <div
                        key={swatch.hex}
                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-2.5 dark:border-slate-800"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className="h-8 w-8 rounded border border-slate-300 dark:border-slate-700"
                            style={{ backgroundColor: swatch.hex }}
                          />
                          <div className="font-mono text-xs">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {swatch.hex}
                            </p>
                            <p className="text-slate-500 dark:text-slate-400">
                              {swatch.rgb} · {swatch.percentage}%
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void copyText(swatch.hex)}
                          className="inline-flex h-8 items-center gap-1 rounded border border-slate-300 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          {copiedValue === swatch.hex ? w.copiedLabel : w.copyHex}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* --- METADATA INSPECTOR / REMOVER PANEL --- */}
              {(tool.workspace === 'metadata-inspect' || tool.workspace === 'metadata-remove') && (
                <div className="space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {w.metadataFoundHeading} ({source.metadata.entries.length})
                  </h2>
                  {source.metadata.entries.length === 0 ? (
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {w.metadataNoneFound}
                    </p>
                  ) : (
                    <div
                      data-testid="metadata-entries-list"
                      className="max-h-72 overflow-auto rounded-lg border border-slate-200 dark:border-slate-800"
                    >
                      <table className="w-full text-left text-xs">
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                          {source.metadata.entries.map((entry) => (
                            <tr key={`${entry.group}-${entry.key}`}>
                              <th className="px-3 py-2 font-medium text-slate-600 dark:text-slate-400">
                                {entry.key}
                                <span className="block text-[10px] text-slate-500">{entry.group}</span>
                              </th>
                              <td className="px-3 py-2 font-mono text-slate-900 dark:text-slate-100">
                                {entry.value}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {source.metadata.uninspectedNotes.length > 0 && (
                    <ul className="list-disc pl-4 text-xs text-slate-500 dark:text-slate-400">
                      {source.metadata.uninspectedNotes.map((note, idx) => (
                        <li key={idx}>{note}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* --- TARGET SIZE CONTROLS --- */}
              {tool.workspace === 'target-size' && (
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="target-kb-input"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {w.targetSizeLabel}
                    </label>
                    <input
                      id="target-kb-input"
                      type="number"
                      min={10}
                      max={10000}
                      value={settings.targetSizeKB ?? 200}
                      onChange={(e) =>
                        updateSettings((prev) => ({
                          ...prev,
                          targetSizeKB: Math.max(10, Number(e.target.value) || 100),
                        }))
                      }
                      className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-mono tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {w.kbConvention}
                    </p>
                  </div>

                  {source.file.size <= (settings.targetSizeKB ?? 200) * 1000 && (
                    <div
                      data-testid="precheck-under-target"
                      className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                    >
                      {w.alreadyUnderTarget
                        .replace('{current}', formatBytesDecimal(source.file.size))
                        .replace('{target}', `${settings.targetSizeKB ?? 200} KB`)}
                    </div>
                  )}

                  <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.allowResizeForTarget)}
                      onChange={(e) =>
                        updateSettings((prev) => ({
                          ...prev,
                          allowResizeForTarget: e.target.checked,
                        }))
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-sky-600"
                    />
                    <span>{w.allowResizeForTarget}</span>
                  </label>
                </div>
              )}

              {/* --- RESIZE CONTROLS --- */}
              {tool.workspace === 'resize' && (
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="resize-mode-select"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {w.resizeModeLabel}
                    </label>
                    <select
                      id="resize-mode-select"
                      value={settings.resizeMode}
                      onChange={(e) =>
                        updateSettings((prev) => ({
                          ...prev,
                          enableResize: true,
                          resizeMode: e.target.value as ResizeMode,
                        }))
                      }
                      className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value="exact">{w.resizeModes.exact}</option>
                      <option value="percentage">{w.resizeModes.percentage}</option>
                      <option value="fit">{w.resizeModes.fit}</option>
                      <option value="fill">{w.resizeModes.fill}</option>
                      <option value="pad">{w.resizeModes.pad}</option>
                    </select>
                  </div>

                  {settings.resizeMode === 'percentage' ? (
                    <div className="space-y-2">
                      <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                        <label htmlFor="resize-pct-input">{w.percentageLabel}</label>
                        <span className="font-mono tabular-nums">{settings.percentage}%</span>
                      </div>
                      <input
                        id="resize-pct-input"
                        type="range"
                        min={10}
                        max={200}
                        value={settings.percentage}
                        onChange={(e) =>
                          updateSettings((prev) => ({
                            ...prev,
                            enableResize: true,
                            percentage: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-sky-600"
                      />
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="resize-width-input"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            {w.widthLabel}
                          </label>
                          <input
                            id="resize-width-input"
                            type="number"
                            min={8}
                            max={8000}
                            value={settings.width}
                            onChange={(e) => {
                              const nextW = Math.max(8, Number(e.target.value) || 8);
                              updateSettings((prev) => ({
                                ...prev,
                                enableResize: true,
                                width: nextW,
                                height:
                                  lockAspect && prev.resizeMode === 'exact'
                                    ? Math.max(8, Math.round((nextW / source.width) * source.height))
                                    : prev.height,
                              }));
                            }}
                            className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-mono tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="resize-height-input"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            {w.heightLabel}
                          </label>
                          <input
                            id="resize-height-input"
                            type="number"
                            min={8}
                            max={8000}
                            value={settings.height}
                            onChange={(e) => {
                              const nextH = Math.max(8, Number(e.target.value) || 8);
                              updateSettings((prev) => ({
                                ...prev,
                                enableResize: true,
                                height: nextH,
                                width:
                                  lockAspect && prev.resizeMode === 'exact'
                                    ? Math.max(8, Math.round((nextH / source.height) * source.width))
                                    : prev.width,
                              }));
                            }}
                            className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-mono tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          />
                        </div>
                      </div>

                      {settings.resizeMode === 'exact' && (
                        <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                          <input
                            type="checkbox"
                            checked={lockAspect}
                            onChange={(e) => setLockAspect(e.target.checked)}
                            className="h-4 w-4 rounded accent-sky-600"
                          />
                          <span>{w.lockAspect}</span>
                        </label>
                      )}
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={settings.allowUpscale}
                        onChange={(e) =>
                          updateSettings((prev) => ({ ...prev, allowUpscale: e.target.checked }))
                        }
                        className="h-4 w-4 rounded accent-sky-600"
                      />
                      <span>{w.allowUpscale}</span>
                    </label>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{w.upscaleHint}</p>
                  </div>
                </div>
              )}

              {/* --- CROP CONTROLS --- */}
              {tool.workspace === 'crop' && settings.cropRect && (
                <div className="space-y-4">
                  <div>
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {w.cropAspectLabel}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {[
                        { label: w.cropFree, ratio: null },
                        { label: '1:1', ratio: 1 },
                        { label: '4:3', ratio: 4 / 3 },
                        { label: '3:2', ratio: 3 / 2 },
                        { label: '16:9', ratio: 16 / 9 },
                        { label: '9:16', ratio: 9 / 16 },
                      ].map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => {
                            setCropAspect(opt.ratio);
                            const nextRect = createCenteredAspectCrop(
                              source.width,
                              source.height,
                              opt.ratio
                            );
                            updateSettings((prev) => ({ ...prev, cropRect: nextRect }));
                          }}
                          className={`h-8 rounded-md px-2.5 text-xs font-semibold ${
                            cropAspect === opt.ratio
                              ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                              : 'border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {(['x', 'y', 'width', 'height'] as const).map((field) => {
                      const labelMap = {
                        x: w.cropX,
                        y: w.cropY,
                        width: w.cropWidth,
                        height: w.cropHeight,
                      };
                      return (
                        <div key={field}>
                          <label
                            htmlFor={`crop-${field}`}
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            {labelMap[field]}
                          </label>
                          <input
                            id={`crop-${field}`}
                            type="number"
                            min={field === 'x' || field === 'y' ? 0 : 8}
                            max={field === 'x' || field === 'width' ? source.width : source.height}
                            value={settings.cropRect![field]}
                            onChange={(e) => {
                              const val = Number(e.target.value) || 0;
                              const next: Rect = clampCropRect(
                                { ...settings.cropRect!, [field]: val },
                                source.width,
                                source.height
                              );
                              updateSettings((prev) => ({ ...prev, cropRect: next }));
                            }}
                            className="mt-1 h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm font-mono tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* --- ROTATE & FLIP CONTROLS --- */}
              {tool.workspace === 'rotate-flip' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateSettings((prev) => ({
                          ...prev,
                          rotateDegrees: (prev.rotateDegrees - 90 + 360) % 360,
                        }))
                      }
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>{w.rotateLeft}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSettings((prev) => ({
                          ...prev,
                          rotateDegrees: (prev.rotateDegrees + 90) % 360,
                        }))
                      }
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <RotateCw className="h-4 w-4" aria-hidden="true" />
                      <span>{w.rotateRight}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSettings((prev) => ({ ...prev, flipH: !prev.flipH }))}
                      aria-pressed={settings.flipH}
                      className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-md border text-xs font-semibold ${
                        settings.flipH
                          ? 'border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-950 dark:text-sky-200'
                          : 'border-slate-300 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      <FlipHorizontal className="h-4 w-4" aria-hidden="true" />
                      <span>{w.flipHorizontal}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSettings((prev) => ({ ...prev, flipV: !prev.flipV }))}
                      aria-pressed={settings.flipV}
                      className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-md border text-xs font-semibold ${
                        settings.flipV
                          ? 'border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-950 dark:text-sky-200'
                          : 'border-slate-300 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      <FlipVertical className="h-4 w-4" aria-hidden="true" />
                      <span>{w.flipVertical}</span>
                    </button>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <label htmlFor="custom-angle-slider">{w.customAngle}</label>
                      <span className="font-mono tabular-nums">{settings.rotateDegrees}°</span>
                    </div>
                    <input
                      id="custom-angle-slider"
                      type="range"
                      min={-180}
                      max={180}
                      value={settings.rotateDegrees > 180 ? settings.rotateDegrees - 360 : settings.rotateDegrees}
                      onChange={(e) =>
                        updateSettings((prev) => ({
                          ...prev,
                          rotateDegrees: Number(e.target.value),
                        }))
                      }
                      className="mt-1.5 w-full accent-sky-600"
                    />
                  </div>

                  {settings.rotateDegrees % 90 !== 0 && (
                    <div>
                      <label
                        htmlFor="rotate-edge-select"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        {w.edgeBehavior}
                      </label>
                      <select
                        id="rotate-edge-select"
                        value={settings.rotateEdgeBehavior}
                        onChange={(e) =>
                          updateSettings((prev) => ({
                            ...prev,
                            rotateEdgeBehavior: e.target.value as 'expand' | 'crop',
                          }))
                        }
                        className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      >
                        <option value="expand">{w.edgeExpand}</option>
                        <option value="crop">{w.edgeCrop}</option>
                      </select>
                    </div>
                  )}
                </div>
              )}

              {/* --- EXPAND CANVAS CONTROLS --- */}
              {tool.workspace === 'expand-canvas' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    {(
                      [
                        ['padTop', w.padTop],
                        ['padRight', w.padRight],
                        ['padBottom', w.padBottom],
                        ['padLeft', w.padLeft],
                      ] as const
                    ).map(([key, label]) => (
                      <div key={key}>
                        <label
                          htmlFor={`expand-${key}`}
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                        >
                          {label}
                        </label>
                        <input
                          id={`expand-${key}`}
                          type="number"
                          min={0}
                          max={2000}
                          value={settings[key]}
                          onChange={(e) =>
                            updateSettings((prev) => ({
                              ...prev,
                              [key]: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="mt-1 h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm font-mono tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        />
                      </div>
                    ))}
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={settings.transparentBackground}
                      onChange={(e) =>
                        updateSettings((prev) => ({
                          ...prev,
                          transparentBackground: e.target.checked,
                          outputFormat: e.target.checked ? 'image/png' : prev.outputFormat,
                        }))
                      }
                      className="h-4 w-4 rounded accent-sky-600"
                    />
                    <span>{w.transparentOption}</span>
                  </label>
                </div>
              )}

              {/* --- ADJUSTMENTS / FILTERS CONTROLS --- */}
              {tool.workspace === 'adjust' && (
                <div className="space-y-3">
                  {(
                    [
                      ['brightness', w.brightness, 20, 200, '%'],
                      ['contrast', w.contrast, 20, 200, '%'],
                      ['saturation', w.saturation, 0, 200, '%'],
                      ['grayscale', w.grayscale, 0, 100, '%'],
                      ['sepia', w.sepia, 0, 100, '%'],
                      ['blur', w.blur, 0, 24, 'px'],
                      ['sharpen', w.sharpen, 0, 100, '%'],
                    ] as const
                  ).map(([key, label, min, max, unit]) => (
                    <div key={key}>
                      <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                        <label htmlFor={`adj-${key}`}>{label}</label>
                        <span className="font-mono tabular-nums">
                          {settings[key]}
                          {unit}
                        </span>
                      </div>
                      <input
                        id={`adj-${key}`}
                        type="range"
                        min={min}
                        max={max}
                        value={settings[key]}
                        onChange={(e) =>
                          updateSettings((prev) => ({
                            ...prev,
                            [key]: Number(e.target.value),
                          }))
                        }
                        className="mt-1 w-full accent-sky-600"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* --- ROUNDED CORNERS CONTROLS --- */}
              {tool.workspace === 'rounded-corners' && (
                <div className="space-y-3">
                  <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <label htmlFor="corner-radius-slider">{w.cornerRadiusLabel}</label>
                    <span className="font-mono tabular-nums">{settings.cornerRadius} px</span>
                  </div>
                  <input
                    id="corner-radius-slider"
                    type="range"
                    min={0}
                    max={Math.floor(Math.min(source.width, source.height) / 2)}
                    value={settings.cornerRadius}
                    onChange={(e) =>
                      updateSettings((prev) => ({
                        ...prev,
                        cornerRadius: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-sky-600"
                  />
                </div>
              )}

              {/* --- WATERMARK CONTROLS (TEXT & IMAGE) --- */}
              {(tool.workspace === 'watermark-text' || tool.workspace === 'watermark-image') && (
                <div className="space-y-4">
                  {tool.workspace === 'watermark-text' ? (
                    <div className="space-y-3">
                      <div>
                        <label
                          htmlFor="wm-text-input"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                        >
                          {w.watermarkTextLabel}
                        </label>
                        <input
                          id="wm-text-input"
                          type="text"
                          value={settings.watermarkText}
                          onChange={(e) =>
                            updateSettings((prev) => ({ ...prev, watermarkText: e.target.value }))
                          }
                          className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="wm-color-input"
                          className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                        >
                          {w.watermarkColor}
                        </label>
                        <input
                          id="wm-color-input"
                          type="color"
                          value={settings.watermarkColor}
                          onChange={(e) =>
                            updateSettings((prev) => ({ ...prev, watermarkColor: e.target.value }))
                          }
                          className="h-9 w-14 cursor-pointer rounded border border-slate-300 dark:border-slate-700"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {w.watermarkImageLabel}
                      </p>
                      <button
                        type="button"
                        onClick={() => overlayInputRef.current?.click()}
                        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{overlayFileName || w.watermarkSelectLogo}</span>
                      </button>
                    </div>
                  )}

                  {/* 9-point placement grid */}
                  <div>
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {w.watermarkPosition}
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-1.5">
                      {ANCHOR_OPTIONS.map((anchor) => (
                        <button
                          key={anchor}
                          type="button"
                          onClick={() =>
                            updateSettings((prev) => ({ ...prev, watermarkAnchor: anchor }))
                          }
                          aria-pressed={settings.watermarkAnchor === anchor}
                          className={`h-8 rounded border text-[11px] font-medium ${
                            settings.watermarkAnchor === anchor
                              ? 'border-sky-600 bg-sky-700 text-white dark:border-sky-400 dark:bg-sky-500 dark:text-slate-950'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {anchor}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <label htmlFor="wm-opacity">{w.watermarkOpacity}</label>
                      <span className="font-mono tabular-nums">{settings.watermarkOpacity}%</span>
                    </div>
                    <input
                      id="wm-opacity"
                      type="range"
                      min={10}
                      max={100}
                      value={settings.watermarkOpacity}
                      onChange={(e) =>
                        updateSettings((prev) => ({
                          ...prev,
                          watermarkOpacity: Number(e.target.value),
                        }))
                      }
                      className="mt-1 w-full accent-sky-600"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <label htmlFor="wm-scale">{w.watermarkScale}</label>
                      <span className="font-mono tabular-nums">{settings.watermarkScale}%</span>
                    </div>
                    <input
                      id="wm-scale"
                      type="range"
                      min={8}
                      max={60}
                      value={settings.watermarkScale}
                      onChange={(e) =>
                        updateSettings((prev) => ({
                          ...prev,
                          watermarkScale: Number(e.target.value),
                        }))
                      }
                      className="mt-1 w-full accent-sky-600"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <label htmlFor="wm-margin">{w.watermarkMargin}</label>
                      <span className="font-mono tabular-nums">{settings.watermarkMargin} px</span>
                    </div>
                    <input
                      id="wm-margin"
                      type="range"
                      min={0}
                      max={120}
                      value={settings.watermarkMargin}
                      onChange={(e) =>
                        updateSettings((prev) => ({
                          ...prev,
                          watermarkMargin: Number(e.target.value),
                        }))
                      }
                      className="mt-1 w-full accent-sky-600"
                    />
                  </div>
                </div>
              )}

              {/* --- COMMON OUTPUT FORMAT & QUALITY CONTROLS (all export tools) --- */}
              {!isInspectOnly && (
                <div
                  className={
                    tool.workspace === 'convert' ||
                    tool.workspace === 'compress' ||
                    tool.workspace === 'metadata-remove'
                      ? 'space-y-4'
                      : 'space-y-4 border-t border-slate-200 pt-4 dark:border-slate-800'
                  }
                >
                  <div>
                    <label
                      htmlFor="output-format-select"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {w.outputFormatLabel}
                    </label>
                    <select
                      id="output-format-select"
                      disabled={Boolean(tool.defaults.lockOutputFormat)}
                      value={settings.outputFormat}
                      onChange={(e) =>
                        updateSettings((prev) => ({
                          ...prev,
                          outputFormat: e.target.value as OutputFormat,
                        }))
                      }
                      className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 disabled:opacity-75 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value="image/jpeg">JPEG (.jpg)</option>
                      <option value="image/png">PNG (.png)</option>
                      <option value="image/webp">WebP (.webp)</option>
                      <option value="image/avif">AVIF (.avif — local WASM)</option>
                      <option value="image/bmp">BMP (.bmp)</option>
                    </select>
                  </div>

                  {/* Quality controls for JPEG / WebP / AVIF (outside target-size mode) */}
                  {tool.workspace !== 'target-size' &&
                    (settings.outputFormat === 'image/jpeg' ||
                      settings.outputFormat === 'image/webp' ||
                      settings.outputFormat === 'image/avif') && (
                      <div className="space-y-2.5">
                        <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                          <label htmlFor="quality-slider">{w.qualityLabel}</label>
                          <span className="font-mono tabular-nums">{settings.quality}%</span>
                        </div>
                        <input
                          id="quality-slider"
                          type="range"
                          min={15}
                          max={100}
                          value={settings.quality}
                          onChange={(e) =>
                            updateSettings((prev) => ({
                              ...prev,
                              quality: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-sky-600"
                        />
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            { label: w.qualityPresetLow, val: 60 },
                            { label: w.qualityPresetBalanced, val: 80 },
                            { label: w.qualityPresetHigh, val: 92 },
                          ].map((preset) => (
                            <button
                              key={preset.val}
                              type="button"
                              onClick={() =>
                                updateSettings((prev) => ({ ...prev, quality: preset.val }))
                              }
                              className={`h-7 rounded border px-2 text-[11px] font-medium ${
                                settings.quality === preset.val
                                  ? 'border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-950 dark:text-sky-200'
                                  : 'border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                  {/* Real PNG palette controls affecting PNG output bytes */}
                  {settings.outputFormat === 'image/png' && (
                    <div>
                      <label
                        htmlFor="png-colors-select"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        {w.pngColorsLabel}
                      </label>
                      <select
                        id="png-colors-select"
                        value={settings.pngColors}
                        onChange={(e) =>
                          updateSettings((prev) => ({
                            ...prev,
                            pngColors: Number(e.target.value),
                          }))
                        }
                        className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      >
                        <option value={0}>{w.pngLossless}</option>
                        <option value={256}>256 colors (indexed PNG)</option>
                        <option value={128}>128 colors (smaller indexed PNG)</option>
                        <option value={64}>64 colors (compact graphics)</option>
                        <option value={32}>32 colors (flat icons)</option>
                        <option value={16}>16 colors (minimal palette)</option>
                      </select>
                    </div>
                  )}

                  {/* Matte background selector when alpha meets JPEG/BMP or padding/rotation */}
                  {(settings.outputFormat === 'image/jpeg' ||
                    settings.outputFormat === 'image/bmp' ||
                    tool.workspace === 'expand-canvas' ||
                    settings.resizeMode === 'pad') &&
                    !settings.transparentBackground && (
                      <div className="space-y-2">
                        {source.hasTransparency && settings.outputFormat === 'image/jpeg' && (
                          <p className="text-xs text-amber-800 dark:text-amber-300">
                            {w.transparentBackgroundNotice}
                          </p>
                        )}
                        <div className="flex items-center justify-between gap-3">
                          <label
                            htmlFor="matte-color-input"
                            className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            {w.backgroundColorLabel}
                          </label>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
                              {settings.backgroundColor}
                            </span>
                            <input
                              id="matte-color-input"
                              type="color"
                              value={settings.backgroundColor}
                              onChange={(e) =>
                                updateSettings((prev) => ({
                                  ...prev,
                                  backgroundColor: e.target.value,
                                }))
                              }
                              className="h-9 w-12 cursor-pointer rounded border border-slate-300 dark:border-slate-700"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                  {/* Primary Action & Download Buttons */}
                  <div className="space-y-2.5 pt-2">
                    {!isProcessing ? (
                      <button
                        key="process-btn"
                        type="button"
                        data-testid="workspace-process-button"
                        disabled={animatedPendingConfirm}
                        onClick={() => void handleRunExport()}
                        className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                      >
                        {tool.workspace === 'metadata-remove' ? w.metadataStripButton : w.process}
                      </button>
                    ) : (
                      <button
                        key="cancel-btn"
                        type="button"
                        data-testid="workspace-cancel-button"
                        onClick={handleCancelProcessing}
                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-rose-700 px-4 text-sm font-semibold text-white hover:bg-rose-800"
                      >
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {w.processing} ({w.cancel})
                        </span>
                      </button>
                    )}

                    {result && (
                      <div className="grid gap-2 sm:grid-cols-2">
                        <a
                          href={result.url}
                          download={result.fileName}
                          data-testid="workspace-download-link"
                          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                        >
                          <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {w.download} ({formatBytesDecimal(result.outputBytes)})
                          </span>
                        </a>
                        <button
                          type="button"
                          data-testid="continue-editing-button"
                          onClick={() => {
                            const nextFile = new File([result.blob], result.fileName, {
                              type: result.outputFormat,
                            });
                            setHandoffFile(nextFile);
                          }}
                          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-sky-700 bg-white px-4 text-sm font-semibold text-sky-800 transition-colors hover:bg-sky-50 dark:border-sky-400 dark:bg-slate-900 dark:text-sky-300 dark:hover:bg-slate-800"
                        >
                          <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">{w.continueEditing}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
