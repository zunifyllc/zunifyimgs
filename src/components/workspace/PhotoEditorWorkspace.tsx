'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Crop as CropIcon,
  Download,
  Grid,
  Image as ImageIcon,
  Redo2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Scaling,
  ShieldCheck,
  Stamp,
  Trash2,
  Undo2,
  Upload,
  XCircle,
} from 'lucide-react';
import { getDictionary } from '@/lib/i18n/dictionaries';
import type { LocalizedToolView } from '@/lib/tools/types';
import {
  exportEditorImage,
  inspectAndDecodeFile,
  PipelineError,
  releaseDecodedSource,
  renderEditorCanvas,
  type DecodedSourceImage,
  type ProcessResult,
} from '@/lib/image/pipeline';
import {
  applyCropStep,
  applyRotateStep,
  buildEditedFilename,
  commitEditorHistory,
  commitFromOriginSnapshot,
  computeFinalEditorDimensions,
  createEditorHistory,
  createInitialEditorSnapshot,
  EDITOR_MAX_DIM,
  EDITOR_MIN_DIM,
  redoEditorHistory,
  replacePresentWithoutHistory,
  undoEditorHistory,
  updateResizeDimensions,
  type EditorExportFormat,
  type EditorHistoryState,
  type EditorSnapshot,
  type EditorTab,
} from '@/lib/image/editorState';
import { formatBytesDecimal } from '@/lib/image/signatures';
import {
  clampCropRect,
  createCenteredAspectCrop,
  type Rect,
  type WatermarkAnchor,
} from '@/lib/image/geometry';
import { CropOverlay } from './CropOverlay';

interface PhotoEditorWorkspaceProps {
  tool: LocalizedToolView;
  initialFile?: File | null;
  sourceToolName?: string;
  onExitHandoff?: () => void;
}

const FORMAT_OPTIONS: Array<{ value: EditorExportFormat; label: string; ext: string }> = [
  { value: 'image/webp', label: 'WebP', ext: 'webp' },
  { value: 'image/jpeg', label: 'JPG', ext: 'jpg' },
  { value: 'image/png', label: 'PNG', ext: 'png' },
];

const WATERMARK_CORNERS: WatermarkAnchor[] = [
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
  'center',
];

function preferredExportFormatForSource(
  mime: string | undefined,
  hasTransparency: boolean
): EditorExportFormat {
  if (hasTransparency) return 'image/png';
  if (mime === 'image/jpeg') return 'image/jpeg';
  if (mime === 'image/png') return 'image/png';
  return 'image/webp';
}

function formatEditorPipelineError(err: unknown, locale: LocalizedToolView['locale']): string {
  const w = getDictionary(locale).workspace;
  if (err instanceof PipelineError) {
    switch (err.code) {
      case 'ZERO_BYTE':
        return w.errorZeroByte;
      case 'FILE_TOO_LARGE':
        return w.errorFileSizeLimit;
      case 'PIXEL_LIMIT':
        return w.errorPixelLimit
          .replace('{w}', String(err.details?.w ?? ''))
          .replace('{h}', String(err.details?.h ?? ''));
      case 'SVG_BLOCKED':
        return w.errorSvgBlocked.replace('{reason}', String(err.details?.reason ?? 'unsafe'));
      case 'UNSUPPORTED':
        return w.errorUnsupported.replace('{sig}', String(err.details?.sig ?? 'unknown'));
      case 'ENCODER_UNAVAILABLE':
        return w.errorEncoderUnavailable.replace('{format}', String(err.details?.format ?? ''));
      case 'CANCELLED':
        return w.errorCancelled;
      default:
        return w.errorCorrupt;
    }
  }
  return err instanceof Error ? err.message : w.errorCorrupt;
}

export function PhotoEditorWorkspace({
  tool,
  initialFile = null,
  sourceToolName,
  onExitHandoff,
}: PhotoEditorWorkspaceProps) {
  const dict = getDictionary(tool.locale);
  const w = dict.workspace;
  const ed = w.editor;

  const [source, setSource] = useState<DecodedSourceImage | null>(null);
  const [history, setHistory] = useState<EditorHistoryState>(() =>
    createEditorHistory(createInitialEditorSnapshot(1200, 800, false, 'image/webp'))
  );
  const [activeTab, setActiveTab] = useState<EditorTab>('crop');

  // Pending crop selection in current post-geometry pixel coordinates
  const [draftCropRect, setDraftCropRect] = useState<Rect>({
    x: 0,
    y: 0,
    width: 1200,
    height: 800,
  });
  const [cropAspect, setCropAspect] = useState<number | null>(null);

  // Local text state for resize pixel inputs so typing multi-digit values is smooth
  const [widthInput, setWidthInput] = useState<string>('1200');
  const [heightInput, setHeightInput] = useState<string>('800');

  // Optional image watermark overlay decoded locally
  const [overlaySource, setOverlaySource] = useState<DecodedSourceImage | null>(null);

  const [isLoadingFile, setIsLoadingFile] = useState<boolean>(Boolean(initialFile));
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showCheckerboard, setShowCheckerboard] = useState<boolean>(true);
  const [dragActive, setDragActive] = useState<boolean>(false);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [cropBaseUrl, setCropBaseUrl] = useState<string | null>(null);
  const [exportResult, setExportResult] = useState<ProcessResult | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const overlayInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const cropBaseUrlRef = useRef<string | null>(null);
  const exportResultRef = useRef<ProcessResult | null>(null);
  const sourceRef = useRef<DecodedSourceImage | null>(null);
  const overlayRef = useRef<DecodedSourceImage | null>(null);

  // Origin snapshot captured at pointer-down / text-focus to group continuous edits into 1 Undo step
  const gestureOriginRef = useRef<EditorSnapshot | null>(null);

  const snapshot = history.present;
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  const dims = useMemo(() => {
    if (!source) {
      return { width: 0, height: 0, geoWidth: 0, geoHeight: 0 };
    }
    return computeFinalEditorDimensions(source.width, source.height, snapshot);
  }, [source, snapshot]);

  const clearExportResult = useCallback(() => {
    if (exportResultRef.current) {
      URL.revokeObjectURL(exportResultRef.current.url);
      exportResultRef.current = null;
    }
    setExportResult(null);
  }, []);

  const formatPipelineError = useCallback(
    (err: unknown): string => formatEditorPipelineError(err, tool.locale),
    [tool.locale]
  );

  const syncCropAndInputsFromSnapshot = useCallback(
    (srcW: number, srcH: number, nextSnap: EditorSnapshot, keepAspect: number | null = null) => {
      const nextDims = computeFinalEditorDimensions(srcW, srcH, nextSnap);
      setDraftCropRect(
        createCenteredAspectCrop(nextDims.geoWidth, nextDims.geoHeight, keepAspect)
      );
      setCropAspect(keepAspect);
      setWidthInput(String(nextDims.width));
      setHeightInput(String(nextDims.height));
    },
    []
  );

  const flushPendingGesture = useCallback(() => {
    const origin = gestureOriginRef.current;
    if (!origin) return;
    gestureOriginRef.current = null;
    setHistory((prev) => commitFromOriginSnapshot(prev, origin, prev.present));
  }, []);

  const commitSnapshot = useCallback(
    (updater: (prev: EditorSnapshot) => EditorSnapshot) => {
      flushPendingGesture();
      clearExportResult();
      const nextSnap = updater(history.present);
      if (sourceRef.current) {
        const nextDims = computeFinalEditorDimensions(
          sourceRef.current.width,
          sourceRef.current.height,
          nextSnap
        );
        setWidthInput(String(nextDims.width));
        setHeightInput(String(nextDims.height));
      }
      setHistory((prev) => commitEditorHistory(prev, nextSnap));
    },
    [clearExportResult, flushPendingGesture, history.present]
  );

  const loadPhotoFile = useCallback(
    async (file: File) => {
      abortRef.current?.abort();
      setIsLoadingFile(true);
      setErrorMessage(null);
      clearExportResult();
      gestureOriginRef.current = null;

      try {
        const decoded = await inspectAndDecodeFile(file);
        if (sourceRef.current) {
          releaseDecodedSource(sourceRef.current);
        }
        sourceRef.current = decoded;
        setSource(decoded);

        const preferredFmt = preferredExportFormatForSource(
          decoded.signature.mime,
          decoded.hasTransparency
        );
        const initialSnap = createInitialEditorSnapshot(
          decoded.width,
          decoded.height,
          decoded.hasTransparency,
          preferredFmt
        );
        setHistory(createEditorHistory(initialSnap));
        syncCropAndInputsFromSnapshot(decoded.width, decoded.height, initialSnap, null);
        setActiveTab('crop');
      } catch (err) {
        setErrorMessage(formatPipelineError(err));
      } finally {
        setIsLoadingFile(false);
      }
    },
    [clearExportResult, formatPipelineError, syncCropAndInputsFromSnapshot]
  );

  // Auto-load handed-off file from "Continue editing" / "Seguir editando" in memory
  useEffect(() => {
    if (!initialFile) return;
    let cancelled = false;

    void (async () => {
      try {
        const decoded = await inspectAndDecodeFile(initialFile);
        if (cancelled) {
          releaseDecodedSource(decoded);
          return;
        }
        if (sourceRef.current) {
          releaseDecodedSource(sourceRef.current);
        }
        sourceRef.current = decoded;
        setSource(decoded);

        const preferredFmt = preferredExportFormatForSource(
          decoded.signature.mime,
          decoded.hasTransparency
        );
        const initialSnap = createInitialEditorSnapshot(
          decoded.width,
          decoded.height,
          decoded.hasTransparency,
          preferredFmt
        );
        setHistory(createEditorHistory(initialSnap));
        syncCropAndInputsFromSnapshot(decoded.width, decoded.height, initialSnap, null);
        setActiveTab('crop');
        setErrorMessage(null);
      } catch (err) {
        if (!cancelled) {
          setErrorMessage(formatPipelineError(err));
        }
      } finally {
        if (!cancelled) {
          setIsLoadingFile(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [initialFile, formatPipelineError, syncCropAndInputsFromSnapshot]);

  // Clipboard paste support
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            const ext = item.type.split('/')[1] || 'png';
            const pasted = new File([blob], `clipboard-image.${ext}`, { type: item.type });
            void loadPhotoFile(pasted);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [loadPhotoFile]);

  // Cleanup canvases and object URLs on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      if (cropBaseUrlRef.current) URL.revokeObjectURL(cropBaseUrlRef.current);
      if (exportResultRef.current) URL.revokeObjectURL(exportResultRef.current.url);
      if (sourceRef.current) releaseDecodedSource(sourceRef.current);
      if (overlayRef.current) releaseDecodedSource(overlayRef.current);
    };
  }, []);

  // Render live preview (full cumulative pipeline) and geometry-only crop base
  useEffect(() => {
    if (!source) return;
    let cancelled = false;

    const timer = window.setTimeout(() => {
      try {
        const previewCanvas = renderEditorCanvas(
          source.canvas,
          snapshot,
          overlaySource?.canvas ?? null,
          { maxPreviewDim: 1100, geometryOnly: false }
        );

        previewCanvas.toBlob(
          (blob) => {
            previewCanvas.width = 0;
            previewCanvas.height = 0;
            if (cancelled || !blob) return;
            const nextUrl = URL.createObjectURL(blob);
            if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
            previewUrlRef.current = nextUrl;
            setPreviewUrl(nextUrl);
          },
          'image/png'
        );

        const cropCanvas = renderEditorCanvas(source.canvas, snapshot, null, {
          maxPreviewDim: 1100,
          geometryOnly: true,
        });

        cropCanvas.toBlob(
          (blob) => {
            cropCanvas.width = 0;
            cropCanvas.height = 0;
            if (cancelled || !blob) return;
            const nextUrl = URL.createObjectURL(blob);
            if (cropBaseUrlRef.current) URL.revokeObjectURL(cropBaseUrlRef.current);
            cropBaseUrlRef.current = nextUrl;
            setCropBaseUrl(nextUrl);
          },
          'image/png'
        );
      } catch {
        // Keep previous preview on transient canvas errors
      }
    }, 30);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [source, snapshot, overlaySource]);

  const handleUndo = useCallback(() => {
    const origin = gestureOriginRef.current;
    const baseHistory = origin
      ? commitFromOriginSnapshot(history, origin, history.present)
      : history;
    gestureOriginRef.current = null;

    const next = undoEditorHistory(baseHistory);
    if (next === baseHistory) return;

    clearExportResult();
    setHistory(next);
    if (sourceRef.current) {
      syncCropAndInputsFromSnapshot(
        sourceRef.current.width,
        sourceRef.current.height,
        next.present,
        null
      );
    }
  }, [clearExportResult, history, syncCropAndInputsFromSnapshot]);

  const handleRedo = useCallback(() => {
    const origin = gestureOriginRef.current;
    const baseHistory = origin
      ? commitFromOriginSnapshot(history, origin, history.present)
      : history;
    gestureOriginRef.current = null;

    const next = redoEditorHistory(baseHistory);
    if (next === baseHistory) return;

    clearExportResult();
    setHistory(next);
    if (sourceRef.current) {
      syncCropAndInputsFromSnapshot(
        sourceRef.current.width,
        sourceRef.current.height,
        next.present,
        null
      );
    }
  }, [clearExportResult, history, syncCropAndInputsFromSnapshot]);

  const handleResetPhoto = useCallback(() => {
    if (!sourceRef.current) return;
    flushPendingGesture();
    clearExportResult();
    if (overlayRef.current) {
      releaseDecodedSource(overlayRef.current);
      overlayRef.current = null;
      setOverlaySource(null);
    }
    const preferredFmt = preferredExportFormatForSource(
      sourceRef.current.signature.mime,
      sourceRef.current.hasTransparency
    );
    const fresh = createInitialEditorSnapshot(
      sourceRef.current.width,
      sourceRef.current.height,
      sourceRef.current.hasTransparency,
      preferredFmt
    );
    setHistory((prev) => commitEditorHistory(prev, fresh));
    syncCropAndInputsFromSnapshot(
      sourceRef.current.width,
      sourceRef.current.height,
      fresh,
      null
    );
  }, [clearExportResult, flushPendingGesture, syncCropAndInputsFromSnapshot]);

  // Keyboard shortcuts for Undo / Redo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!sourceRef.current) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const handleSelectCropAspect = (ratio: number | null) => {
    if (!source) return;
    setCropAspect(ratio);
    setDraftCropRect(createCenteredAspectCrop(dims.geoWidth, dims.geoHeight, ratio));
  };

  const handleApplyCrop = () => {
    if (!source) return;
    const clamped = clampCropRect(draftCropRect, dims.geoWidth, dims.geoHeight);
    const nextSnap = applyCropStep(history.present, source.width, source.height, clamped);
    const nextDims = computeFinalEditorDimensions(source.width, source.height, nextSnap);
    flushPendingGesture();
    clearExportResult();
    setHistory((prev) => commitEditorHistory(prev, nextSnap));
    setDraftCropRect({ x: 0, y: 0, width: nextDims.geoWidth, height: nextDims.geoHeight });
    setCropAspect(null);
    setWidthInput(String(nextDims.width));
    setHeightInput(String(nextDims.height));
  };

  const handleRotate = (delta: 90 | -90) => {
    if (!source) return;
    const nextSnap = applyRotateStep(history.present, source.width, source.height, delta);
    const nextDims = computeFinalEditorDimensions(source.width, source.height, nextSnap);
    flushPendingGesture();
    clearExportResult();
    setHistory((prev) => commitEditorHistory(prev, nextSnap));
    setDraftCropRect({ x: 0, y: 0, width: nextDims.geoWidth, height: nextDims.geoHeight });
    setCropAspect(null);
    setWidthInput(String(nextDims.width));
    setHeightInput(String(nextDims.height));
  };

  const handleResizeInputChange = (axis: 'width' | 'height', rawStr: string) => {
    if (axis === 'width') {
      setWidthInput(rawStr);
    } else {
      setHeightInput(rawStr);
    }
    if (!source) return;
    const parsed = Number.parseInt(rawStr, 10);
    if (!Number.isFinite(parsed) || parsed < EDITOR_MIN_DIM || parsed > EDITOR_MAX_DIM) {
      return;
    }
    clearExportResult();
    const nextSnap = updateResizeDimensions(history.present, source.width, source.height, axis, parsed);
    const nextDims = computeFinalEditorDimensions(source.width, source.height, nextSnap);
    if (axis === 'width') {
      setHeightInput(String(nextDims.height));
    } else {
      setWidthInput(String(nextDims.width));
    }
    setHistory((prev) =>
      gestureOriginRef.current
        ? replacePresentWithoutHistory(prev, nextSnap)
        : commitEditorHistory(prev, nextSnap)
    );
  };

  const handleToggleLockAspect = (checked: boolean) => {
    if (!source) return;
    commitSnapshot((prev) => {
      const next: EditorSnapshot = {
        ...prev,
        resize: {
          ...prev.resize,
          lockAspect: checked,
        },
      };
      if (checked && prev.resize.enabled) {
        return updateResizeDimensions(next, source.width, source.height, 'width', prev.resize.width);
      }
      return next;
    });
  };

  const handleResetResize = () => {
    if (!source) return;
    commitSnapshot((prev) => ({
      ...prev,
      resize: {
        ...prev.resize,
        enabled: false,
        width: dims.geoWidth,
        height: dims.geoHeight,
      },
    }));
  };

  // Continuous slider / text drag helpers (1 grouped undo entry per drag)
  const beginGesture = () => {
    if (!gestureOriginRef.current) {
      gestureOriginRef.current = history.present;
    }
  };

  const updateDuringGesture = (updater: (prev: EditorSnapshot) => EditorSnapshot) => {
    clearExportResult();
    setHistory((prev) => {
      const nextSnap = updater(prev.present);
      if (gestureOriginRef.current) {
        return replacePresentWithoutHistory(prev, nextSnap);
      }
      return commitEditorHistory(prev, nextSnap);
    });
  };

  const endGesture = () => {
    flushPendingGesture();
  };

  const handleSelectOverlayLogo = async (file: File) => {
    try {
      const decoded = await inspectAndDecodeFile(file);
      if (overlayRef.current) {
        releaseDecodedSource(overlayRef.current);
      }
      overlayRef.current = decoded;
      setOverlaySource(decoded);
      commitSnapshot((prev) => ({
        ...prev,
        watermark: {
          ...prev.watermark,
          hasImageOverlay: true,
        },
      }));
    } catch (err) {
      setErrorMessage(formatPipelineError(err));
    }
  };

  const handleRemoveOverlayLogo = () => {
    if (overlayRef.current) {
      releaseDecodedSource(overlayRef.current);
      overlayRef.current = null;
    }
    setOverlaySource(null);
    commitSnapshot((prev) => ({
      ...prev,
      watermark: {
        ...prev.watermark,
        hasImageOverlay: false,
      },
    }));
  };

  const handleExport = async () => {
    if (!source) return;
    flushPendingGesture();
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsExporting(true);
    setErrorMessage(null);
    clearExportResult();

    try {
      const res = await exportEditorImage(
        source,
        history.present,
        overlaySource?.canvas ?? null,
        controller.signal
      );
      exportResultRef.current = res;
      setExportResult(res);
    } catch (err) {
      if (!(err instanceof PipelineError && err.code === 'CANCELLED')) {
        setErrorMessage(formatPipelineError(err));
      }
    } finally {
      setIsExporting(false);
    }
  };

  const handleSwitchTab = (tab: EditorTab) => {
    flushPendingGesture();
    setActiveTab(tab);
    if (tab === 'crop' && source) {
      setDraftCropRect(createCenteredAspectCrop(dims.geoWidth, dims.geoHeight, cropAspect));
    }
  };

  const tabs: Array<{ id: EditorTab; label: string; icon: typeof CropIcon }> = [
    { id: 'crop', label: ed.tabCrop, icon: CropIcon },
    { id: 'rotate', label: ed.tabRotate, icon: RotateCw },
    { id: 'resize', label: ed.tabResize, icon: Scaling },
    { id: 'watermark', label: ed.tabWatermark, icon: Stamp },
    { id: 'export', label: ed.tabExport, icon: Download },
  ];

  const anchorLabel = (anchor: WatermarkAnchor): string => {
    switch (anchor) {
      case 'top-left':
        return ed.anchorTopLeft;
      case 'top-right':
        return ed.anchorTopRight;
      case 'bottom-left':
        return ed.anchorBottomLeft;
      case 'bottom-right':
        return ed.anchorBottomRight;
      default:
        return ed.anchorCenter;
    }
  };

  const plannedFileName = source
    ? buildEditedFilename(source.file.name, snapshot.exportSettings.format)
    : 'photo-edited.webp';

  const hasCropSelectionChange =
    source !== null &&
    (draftCropRect.x !== 0 ||
      draftCropRect.y !== 0 ||
      draftCropRect.width !== dims.geoWidth ||
      draftCropRect.height !== dims.geoHeight);

  return (
    <div className="space-y-5" data-testid="photo-editor-workspace">
      {/* Privacy & Handoff Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-200 bg-sky-50/70 px-4 py-2.5 text-xs text-slate-700 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-slate-300">
        <div className="flex items-center gap-2 font-medium">
          <ShieldCheck
            className="h-4 w-4 shrink-0 text-sky-700 dark:text-sky-400"
            aria-hidden="true"
          />
          <span>
            {sourceToolName
              ? ed.continuedFromNotice.replace('{tool}', sourceToolName)
              : w.localOnlyNotice}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {onExitHandoff && sourceToolName ? (
            <button
              type="button"
              onClick={onExitHandoff}
              data-testid="editor-back-to-tool"
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{ed.backToTool.replace('{tool}', sourceToolName)}</span>
            </button>
          ) : (
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {w.cleanDocumentNotice}
            </span>
          )}
        </div>
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={fileInputRef}
        id="editor-file-input"
        type="file"
        accept={tool.acceptAttr}
        className="sr-only"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) void loadPhotoFile(picked);
          e.currentTarget.value = '';
        }}
      />
      <input
        ref={overlayInputRef}
        id="editor-watermark-overlay-input"
        type="file"
        accept=".png,.webp,.svg,image/png,image/webp,image/svg+xml"
        className="sr-only"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) void handleSelectOverlayLogo(picked);
          e.currentTarget.value = '';
        }}
      />

      {/* Error Alert */}
      {errorMessage && (
        <div
          role="alert"
          className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-xs font-semibold underline"
          >
            {w.cancel}
          </button>
        </div>
      )}

      {/* Initial Dropzone State */}
      {!source ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) void loadPhotoFile(dropped);
          }}
          className={`flex min-h-[300px] flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
            dragActive
              ? 'border-sky-600 bg-sky-50 dark:border-sky-400 dark:bg-sky-950/30'
              : 'border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900'
          }`}
        >
          <Upload className="h-10 w-10 text-sky-700 dark:text-sky-400" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-bold text-slate-950 dark:text-white">
            {isLoadingFile ? w.processing : w.dropTitle}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{w.dropHint}</p>

          <button
            type="button"
            disabled={isLoadingFile}
            onClick={() => fileInputRef.current?.click()}
            data-testid="editor-select-file-button"
            className="mt-5 inline-flex h-11 items-center gap-2 rounded-lg bg-sky-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-sky-800 disabled:opacity-60 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>{w.selectFile}</span>
          </button>

          <p className="mt-5 font-mono text-xs text-slate-500 dark:text-slate-400">
            {tool.acceptedInputs.join(' · ')}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{w.testedLimitsLabel}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Session Info + History Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="min-w-0 flex-1 space-y-0.5">
              <p
                data-testid="editor-filename"
                className="truncate text-sm font-semibold text-slate-950 dark:text-white"
                title={source.file.name}
              >
                {source.file.name}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 tabular-nums dark:text-slate-400">
                <span data-testid="editor-source-dimensions">
                  {ed.sourceLabel}: {source.width} × {source.height} px ·{' '}
                  {formatBytesDecimal(source.file.size)}
                </span>
                <span
                  data-testid="editor-current-dimensions"
                  className="font-semibold text-sky-700 dark:text-sky-400"
                >
                  {ed.outputLabel}: {dims.width} × {dims.height} px
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={!canUndo}
                data-testid="editor-undo"
                aria-label={w.undo}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{w.undo}</span>
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={!canRedo}
                data-testid="editor-redo"
                aria-label={w.redo}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{w.redo}</span>
              </button>
              <button
                type="button"
                onClick={handleResetPhoto}
                data-testid="editor-reset"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{ed.resetPhoto}</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{w.replaceFile}</span>
              </button>
            </div>
          </div>

          {/* Main Responsive Workspace: Desktop side-by-side (7/5), Mobile preview above toolbar */}
          <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
            {/* Preview Canvas Pane */}
            <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {w.previewTab}
                  {snapshot.geometrySteps.length > 0 && (
                    <span className="ml-2 font-mono text-[11px] font-normal text-slate-500 dark:text-slate-400">
                      ({ed.appliedStepsLabel}: {snapshot.geometrySteps.length})
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setShowCheckerboard((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${
                    showCheckerboard
                      ? 'border-sky-600 bg-sky-50 text-sky-800 dark:border-sky-400 dark:bg-sky-950/40 dark:text-sky-300'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-400'
                  }`}
                >
                  <Grid className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{w.checkerboard}</span>
                </button>
              </div>

              <div
                className={`flex min-h-[280px] items-center justify-center overflow-hidden rounded-lg border border-slate-200 p-3 sm:min-h-[420px] dark:border-slate-800 ${
                  showCheckerboard
                    ? 'bg-[repeating-conic-gradient(#e2e8f0_0%_25%,#f8fafc_0%_50%)] bg-[length:16px_16px] dark:bg-[repeating-conic-gradient(#1e293b_0%_25%,#0f172a_0%_50%)]'
                    : 'bg-slate-100 dark:bg-slate-950'
                }`}
              >
                {activeTab === 'crop' && cropBaseUrl ? (
                  <CropOverlay
                    imageSrc={cropBaseUrl}
                    sourceWidth={dims.geoWidth}
                    sourceHeight={dims.geoHeight}
                    cropRect={draftCropRect}
                    aspectRatio={cropAspect}
                    onChange={setDraftCropRect}
                  />
                ) : previewUrl ? (
                  <img
                    src={previewUrl}
                    alt={source.file.name}
                    data-testid="editor-preview-image"
                    className="block max-h-[520px] max-w-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-slate-500">{w.processing}</span>
                )}
              </div>
            </div>

            {/* Controls Pane (Right side on desktop, accessible toolbar + panel below preview on mobile) */}
            <div className="min-w-0 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
              {/* Accessible 5-Tab Toolbar */}
              <div
                role="tablist"
                aria-label={ed.tabsLabel}
                className="flex overflow-x-auto border-b border-slate-200 dark:border-slate-800 sm:grid sm:grid-cols-5"
              >
                {tabs.map((t) => {
                  const Icon = t.icon;
                  const selected = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      data-testid={`editor-tab-${t.id}`}
                      onClick={() => handleSwitchTab(t.id)}
                      className={`flex min-w-max flex-1 shrink-0 flex-col items-center justify-center gap-1 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors sm:min-w-0 sm:px-1.5 ${
                        selected
                          ? 'border-sky-700 bg-sky-50/70 text-sky-800 dark:border-sky-400 dark:bg-sky-950/30 dark:text-sky-300'
                          : 'border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="max-w-full whitespace-nowrap sm:truncate">{t.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Active Tab Panel */}
              <div role="tabpanel" className="space-y-4 p-4 sm:p-5">
                {/* 1. CROP TAB */}
                {activeTab === 'crop' && (
                  <div className="space-y-4">
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {ed.cropHint}
                    </p>

                    <div className="space-y-2">
                      <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {w.cropAspectLabel}
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { label: w.cropFree, ratio: null, testId: 'editor-crop-free' },
                          { label: ed.cropAspectSquare, ratio: 1, testId: 'editor-crop-1-1' },
                          { label: ed.cropAspect43, ratio: 4 / 3, testId: 'editor-crop-4-3' },
                          { label: ed.cropAspect169, ratio: 16 / 9, testId: 'editor-crop-16-9' },
                        ].map((preset) => {
                          const active =
                            preset.ratio === null
                              ? cropAspect === null
                              : cropAspect !== null && Math.abs(cropAspect - preset.ratio) < 0.01;
                          return (
                            <button
                              key={preset.testId}
                              type="button"
                              data-testid={preset.testId}
                              onClick={() => handleSelectCropAspect(preset.ratio)}
                              className={`h-10 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                                active
                                  ? 'border-sky-700 bg-sky-700 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950'
                                  : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                              }`}
                            >
                              {preset.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Crop Box Pixel Readout */}
                    <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs tabular-nums dark:border-slate-800 dark:bg-slate-950">
                      <div>
                        <span className="text-slate-500 dark:text-slate-400">{w.cropWidth}: </span>
                        <strong
                          data-testid="editor-crop-width-readout"
                          className="text-slate-900 dark:text-white"
                        >
                          {draftCropRect.width} px
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500 dark:text-slate-400">{w.cropHeight}: </span>
                        <strong
                          data-testid="editor-crop-height-readout"
                          className="text-slate-900 dark:text-white"
                        >
                          {draftCropRect.height} px
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500 dark:text-slate-400">X: </span>
                        <span className="text-slate-800 dark:text-slate-200">
                          {draftCropRect.x} px
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 dark:text-slate-400">Y: </span>
                        <span className="text-slate-800 dark:text-slate-200">
                          {draftCropRect.y} px
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleApplyCrop}
                        disabled={!hasCropSelectionChange}
                        data-testid="editor-apply-crop"
                        className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                        <span>{ed.applyCrop}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectCropAspect(null)}
                        className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      >
                        {ed.resetCropSelection}
                      </button>
                    </div>
                  </div>
                )}

                {/* 2. ROTATE TAB */}
                {activeTab === 'rotate' && (
                  <div className="space-y-4">
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {ed.rotateHint}
                    </p>

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => handleRotate(-90)}
                        data-testid="editor-rotate-left"
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-900 hover:border-sky-600 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:border-sky-400"
                      >
                        <RotateCcw className="h-4 w-4 text-sky-700 dark:text-sky-400" aria-hidden="true" />
                        <span>{w.rotateLeft}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRotate(90)}
                        data-testid="editor-rotate-right"
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-900 hover:border-sky-600 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:border-sky-400"
                      >
                        <RotateCw className="h-4 w-4 text-sky-700 dark:text-sky-400" aria-hidden="true" />
                        <span>{w.rotateRight}</span>
                      </button>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs tabular-nums dark:border-slate-800 dark:bg-slate-950">
                      <p className="text-slate-500 dark:text-slate-400">
                        {ed.currentDimensionsLabel}
                      </p>
                      <p
                        data-testid="editor-rotate-dimensions"
                        className="mt-1 text-base font-bold text-slate-950 dark:text-white"
                      >
                        {dims.width} × {dims.height} px
                      </p>
                    </div>
                  </div>
                )}

                {/* 3. RESIZE TAB */}
                {activeTab === 'resize' && (
                  <div className="space-y-4">
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {ed.resizeHint}
                    </p>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="editor-resize-width"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                        >
                          {w.widthLabel}
                        </label>
                        <input
                          id="editor-resize-width"
                          type="number"
                          min={EDITOR_MIN_DIM}
                          max={EDITOR_MAX_DIM}
                          value={widthInput}
                          onFocus={beginGesture}
                          onChange={(e) => handleResizeInputChange('width', e.target.value)}
                          onBlur={() => {
                            endGesture();
                            setWidthInput(String(dims.width));
                            setHeightInput(String(dims.height));
                          }}
                          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm tabular-nums text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label
                          htmlFor="editor-resize-height"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                        >
                          {w.heightLabel}
                        </label>
                        <input
                          id="editor-resize-height"
                          type="number"
                          min={EDITOR_MIN_DIM}
                          max={EDITOR_MAX_DIM}
                          value={heightInput}
                          onFocus={beginGesture}
                          onChange={(e) => handleResizeInputChange('height', e.target.value)}
                          onBlur={() => {
                            endGesture();
                            setWidthInput(String(dims.width));
                            setHeightInput(String(dims.height));
                          }}
                          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm tabular-nums text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        />
                      </div>
                    </div>

                    <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-800 dark:text-slate-200">
                      <input
                        id="editor-lock-aspect"
                        type="checkbox"
                        checked={snapshot.resize.lockAspect}
                        onChange={(e) => handleToggleLockAspect(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-sky-700"
                      />
                      <span>{w.lockAspect}</span>
                    </label>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs tabular-nums dark:border-slate-800 dark:bg-slate-950">
                      <div>
                        <p className="text-slate-500 dark:text-slate-400">
                          {ed.finalOutputDimensionsLabel}
                        </p>
                        <p
                          data-testid="editor-output-dimensions"
                          className="mt-0.5 text-base font-bold text-slate-950 dark:text-white"
                        >
                          {dims.width} × {dims.height} px
                        </p>
                      </div>
                      {snapshot.resize.enabled && (
                        <button
                          type="button"
                          onClick={handleResetResize}
                          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                        >
                          {ed.resetDimensions} ({dims.geoWidth} × {dims.geoHeight})
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* 4. WATERMARK TAB */}
                {activeTab === 'watermark' && (
                  <div className="space-y-4">
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {ed.watermarkHint}
                    </p>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="editor-watermark-text"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        {w.watermarkTextLabel}
                      </label>
                      <input
                        id="editor-watermark-text"
                        type="text"
                        value={snapshot.watermark.text}
                        placeholder={ed.watermarkPlaceholder}
                        onFocus={beginGesture}
                        onChange={(e) => {
                          const text = e.target.value;
                          updateDuringGesture((prev) => ({
                            ...prev,
                            watermark: { ...prev.watermark, text },
                          }));
                        }}
                        onBlur={endGesture}
                        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </div>

                    {/* Color + Corner Placement */}
                    <div className="flex items-center justify-between gap-3">
                      <label
                        htmlFor="editor-watermark-color"
                        className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        {w.watermarkColor}
                      </label>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
                          {snapshot.watermark.color}
                        </span>
                        <input
                          id="editor-watermark-color"
                          type="color"
                          value={snapshot.watermark.color}
                          onChange={(e) => {
                            const color = e.target.value;
                            commitSnapshot((prev) => ({
                              ...prev,
                              watermark: { ...prev.watermark, color },
                            }));
                          }}
                          className="h-9 w-12 cursor-pointer rounded border border-slate-300 dark:border-slate-700"
                        />
                      </div>
                    </div>

                    {/* Opacity Slider (grouped into 1 history entry per drag) */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <label
                          htmlFor="editor-watermark-opacity"
                          className="font-semibold text-slate-700 dark:text-slate-300"
                        >
                          {w.watermarkOpacity}
                        </label>
                        <span className="font-mono text-slate-600 dark:text-slate-400">
                          {snapshot.watermark.opacity}%
                        </span>
                      </div>
                      <input
                        id="editor-watermark-opacity"
                        type="range"
                        min={5}
                        max={100}
                        value={snapshot.watermark.opacity}
                        onPointerDown={beginGesture}
                        onPointerUp={endGesture}
                        onBlur={endGesture}
                        onChange={(e) => {
                          const opacity = Number(e.target.value);
                          updateDuringGesture((prev) => ({
                            ...prev,
                            watermark: { ...prev.watermark, opacity },
                          }));
                        }}
                        className="w-full accent-sky-700 dark:accent-sky-400"
                      />
                    </div>

                    {/* Size Slider (grouped into 1 history entry per drag) */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <label
                          htmlFor="editor-watermark-scale"
                          className="font-semibold text-slate-700 dark:text-slate-300"
                        >
                          {ed.watermarkSizeLabel}
                        </label>
                        <span className="font-mono text-slate-600 dark:text-slate-400">
                          {snapshot.watermark.scale}%
                        </span>
                      </div>
                      <input
                        id="editor-watermark-scale"
                        type="range"
                        min={6}
                        max={50}
                        value={snapshot.watermark.scale}
                        onPointerDown={beginGesture}
                        onPointerUp={endGesture}
                        onBlur={endGesture}
                        onChange={(e) => {
                          const scale = Number(e.target.value);
                          updateDuringGesture((prev) => ({
                            ...prev,
                            watermark: { ...prev.watermark, scale },
                          }));
                        }}
                        className="w-full accent-sky-700 dark:accent-sky-400"
                      />
                    </div>

                    {/* Margin Slider */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <label
                          htmlFor="editor-watermark-margin"
                          className="font-semibold text-slate-700 dark:text-slate-300"
                        >
                          {w.watermarkMargin}
                        </label>
                        <span className="font-mono text-slate-600 dark:text-slate-400">
                          {snapshot.watermark.margin} px
                        </span>
                      </div>
                      <input
                        id="editor-watermark-margin"
                        type="range"
                        min={0}
                        max={120}
                        value={snapshot.watermark.margin}
                        onPointerDown={beginGesture}
                        onPointerUp={endGesture}
                        onBlur={endGesture}
                        onChange={(e) => {
                          const margin = Number(e.target.value);
                          updateDuringGesture((prev) => ({
                            ...prev,
                            watermark: { ...prev.watermark, margin },
                          }));
                        }}
                        className="w-full accent-sky-700 dark:accent-sky-400"
                      />
                    </div>

                    {/* Corner Placement */}
                    <div className="space-y-2">
                      <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {ed.watermarkPlacementLabel}
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {WATERMARK_CORNERS.map((anchor) => {
                          const selected = snapshot.watermark.anchor === anchor;
                          return (
                            <button
                              key={anchor}
                              type="button"
                              data-testid={`editor-wm-anchor-${anchor}`}
                              onClick={() =>
                                commitSnapshot((prev) => ({
                                  ...prev,
                                  watermark: { ...prev.watermark, anchor },
                                }))
                              }
                              className={`h-9 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                                anchor === 'center' ? 'col-span-2' : ''
                              } ${
                                selected
                                  ? 'border-sky-700 bg-sky-700 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950'
                                  : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                              }`}
                            >
                              {anchorLabel(anchor)}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Optional Image/Logo Watermark Reuse */}
                    <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                      <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {w.watermarkImageLabel}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => overlayInputRef.current?.click()}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{w.watermarkSelectLogo}</span>
                        </button>
                        {overlaySource && (
                          <button
                            type="button"
                            onClick={handleRemoveOverlayLogo}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 text-xs font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{ed.watermarkRemoveOverlay}</span>
                          </button>
                        )}
                      </div>
                      {overlaySource && (
                        <p className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {overlaySource.file.name} ({overlaySource.width} × {overlaySource.height} px)
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* 5. EXPORT TAB */}
                {activeTab === 'export' && (
                  <div className="space-y-4">
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {ed.exportHint}
                    </p>

                    {/* Format Selector */}
                    <div className="space-y-2">
                      <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {w.outputFormatLabel}
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {FORMAT_OPTIONS.map((fmt) => {
                          const selected = snapshot.exportSettings.format === fmt.value;
                          return (
                            <button
                              key={fmt.value}
                              type="button"
                              data-testid={`editor-format-${fmt.ext}`}
                              onClick={() =>
                                commitSnapshot((prev) => ({
                                  ...prev,
                                  exportSettings: {
                                    ...prev.exportSettings,
                                    format: fmt.value,
                                  },
                                }))
                              }
                              className={`h-10 rounded-lg border text-xs font-bold transition-colors ${
                                selected
                                  ? 'border-sky-700 bg-sky-700 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950'
                                  : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                              }`}
                            >
                              {fmt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Quality Slider (for JPG & WebP) */}
                    {snapshot.exportSettings.format !== 'image/png' ? (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <label
                            htmlFor="editor-export-quality"
                            className="font-semibold text-slate-700 dark:text-slate-300"
                          >
                            {w.qualityLabel}
                          </label>
                          <span className="font-mono text-slate-600 dark:text-slate-400">
                            {snapshot.exportSettings.quality}%
                          </span>
                        </div>
                        <input
                          id="editor-export-quality"
                          type="range"
                          min={10}
                          max={100}
                          value={snapshot.exportSettings.quality}
                          onPointerDown={beginGesture}
                          onPointerUp={endGesture}
                          onBlur={endGesture}
                          onChange={(e) => {
                            const quality = Number(e.target.value);
                            updateDuringGesture((prev) => ({
                              ...prev,
                              exportSettings: { ...prev.exportSettings, quality },
                            }));
                          }}
                          className="w-full accent-sky-700 dark:accent-sky-400"
                        />
                      </div>
                    ) : (
                      <p className="text-xs text-emerald-800 dark:text-emerald-300">
                        {ed.pngTransparencyPreserved}
                      </p>
                    )}

                    {/* JPG Transparency Background Fill Picker */}
                    {snapshot.exportSettings.format === 'image/jpeg' && source.hasTransparency && (
                      <div
                        data-testid="editor-jpg-bg-section"
                        className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-900/60 dark:bg-amber-950/30"
                      >
                        <p className="text-xs text-amber-900 dark:text-amber-200">
                          {ed.jpgTransparencyFillNotice}
                        </p>
                        <div className="flex items-center justify-between gap-3">
                          <label
                            htmlFor="editor-jpg-bg-color"
                            className="text-xs font-semibold text-slate-800 dark:text-slate-200"
                          >
                            {w.backgroundColorLabel}
                          </label>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
                              {snapshot.exportSettings.backgroundColor}
                            </span>
                            <input
                              id="editor-jpg-bg-color"
                              type="color"
                              value={snapshot.exportSettings.backgroundColor}
                              onChange={(e) => {
                                const backgroundColor = e.target.value;
                                commitSnapshot((prev) => ({
                                  ...prev,
                                  exportSettings: { ...prev.exportSettings, backgroundColor },
                                }));
                              }}
                              className="h-9 w-12 cursor-pointer rounded border border-slate-300 dark:border-slate-700"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Summary Card */}
                    <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs tabular-nums dark:border-slate-800 dark:bg-slate-950">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">
                          {ed.finalOutputDimensionsLabel}
                        </span>
                        <strong
                          data-testid="editor-export-dimensions"
                          className="text-slate-950 dark:text-white"
                        >
                          {dims.width} × {dims.height} px
                        </strong>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">
                          {ed.exportFilenameLabel}
                        </span>
                        <strong
                          data-testid="editor-export-filename"
                          className="max-w-[60%] truncate font-mono text-slate-950 dark:text-white"
                          title={plannedFileName}
                        >
                          {plannedFileName}
                        </strong>
                      </div>
                    </div>

                    {/* Export & Download Actions */}
                    <div className="space-y-2.5">
                      {!isExporting ? (
                        <button
                          type="button"
                          onClick={() => void handleExport()}
                          data-testid="editor-export-button"
                          className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                        >
                          {ed.exportButton}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => abortRef.current?.abort()}
                          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-rose-700 px-4 text-sm font-semibold text-white hover:bg-rose-800"
                        >
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          <span>
                            {ed.exportingButton} ({w.cancel})
                          </span>
                        </button>
                      )}

                      {exportResult && (
                        <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                          <div className="flex items-center justify-between text-xs text-emerald-900 tabular-nums dark:text-emerald-200">
                            <span className="font-semibold">{ed.exportReadyTitle}</span>
                            <span>
                              {exportResult.width} × {exportResult.height} px ·{' '}
                              {formatBytesDecimal(exportResult.outputBytes)}
                            </span>
                          </div>
                          <a
                            href={exportResult.url}
                            download={exportResult.fileName}
                            data-testid="editor-download-link"
                            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                          >
                            <Download className="h-4 w-4" aria-hidden="true" />
                            <span>
                              {ed.downloadEdited} ({exportResult.fileName})
                            </span>
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
