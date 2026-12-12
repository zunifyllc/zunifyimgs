'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Cloud,
  CloudUpload,
  CopyPlus,
  Crop as CropIcon,
  Download,
  FlipHorizontal2,
  FlipVertical2,
  Frame,
  Image as ImageIcon,
  Redo2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Scaling,
  ShieldCheck,
  SlidersHorizontal,
  Stamp,
  Trash2,
  Undo2,
  Upload,
  XCircle,
} from 'lucide-react';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { getPhase1Dictionary } from '@/lib/i18n/phase1Dictionary';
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
  applyFlipStep,
  applyRotateStep,
  buildEditedFilename,
  commitEditorHistory,
  commitFromOriginSnapshot,
  computeFinalEditorDimensions,
  createEditorHistory,
  createGenerationGuard,
  createInitialEditorSnapshot,
  deserializePersistedEditorState,
  EDITOR_MAX_DIM,
  EDITOR_MIN_DIM,
  findUnreferencedOverlayIds,
  hasUnsavedEditorChanges,
  redoEditorHistory,
  replacePresentWithoutHistory,
  serializeEditorSnapshot,
  undoEditorHistory,
  updateResizeDimensions,
  type EditorExportFormat,
  type EditorHistoryState,
  type EditorSnapshot,
  type EditorTab,
} from '@/lib/image/editorState';
import { formatBytesDecimal, sanitizeBaseName } from '@/lib/image/signatures';
import {
  clampCropRect,
  createCenteredAspectCrop,
  type Rect,
  type WatermarkAnchor,
} from '@/lib/image/geometry';
import {
  CloudApiError,
  createCloudProject,
  downloadPrivateAssetAsFile,
  fetchCloudStatus,
  fetchUserAsset,
  fetchUserProject,
  updateCloudProject,
  uploadPrivateAsset,
  type CloudProjectDto,
  type CloudStatusResponse,
} from '@/lib/cloud/client';
import { CloudUnavailableNotice } from '@/components/account/CloudUnavailableNotice';
import { InlineEditorAuthModal } from '@/components/account/InlineEditorAuthModal';
import { EditorAdjustPanel, EditorCanvasPanel } from './EditorAdjustCanvasPanels';
import { EditorPreviewStage } from './EditorPreviewStage';

interface PhotoEditorWorkspaceProps {
  tool: LocalizedToolView;
  initialFile?: File | null;
  sourceToolName?: string;
  onExitHandoff?: () => void;
}

interface OverlayRegistryEntry {
  source: DecodedSourceImage;
  cloudAssetId: string | null;
}

interface CloudProjectSession {
  projectId: string | null;
  revision: number;
  originalAssetId: string | null;
  savedSnapshot: EditorSnapshot | null;
  savedTitle: string;
  savedWatermarkAssetId: string | null;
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

function generateClientId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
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
  const ed2 = getPhase1Dictionary(tool.locale).editorV2;

  const [source, setSource] = useState<DecodedSourceImage | null>(null);
  const [history, setHistory] = useState<EditorHistoryState>(() =>
    createEditorHistory(createInitialEditorSnapshot(1200, 800, false, 'image/webp'))
  );
  const [baselineSnapshot, setBaselineSnapshot] = useState<EditorSnapshot | null>(null);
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

  // State snapshot of overlayRegistryRef so render reads pure React state (never ref.current)
  const [overlayEntries, setOverlayEntries] = useState<Record<string, OverlayRegistryEntry>>({});

  // Multi-frame GIF / multi-image HEIC explicit confirmation before flattening/export
  const [multiFramePendingConfirm, setMultiFramePendingConfirm] = useState<boolean>(false);

  const [isLoadingFile, setIsLoadingFile] = useState<boolean>(Boolean(initialFile));
  const [loadingCloudLabel, setLoadingCloudLabel] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [pendingDestructiveAction, setPendingDestructiveAction] = useState<
    | { type: 'replace-file'; file?: File }
    | { type: 'exit-handoff' }
    | null
  >(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [cropBaseUrl, setCropBaseUrl] = useState<string | null>(null);
  const [exportResult, setExportResult] = useState<ProcessResult | null>(null);

  // Cloud account & saved project state
  const [cloudStatus, setCloudStatus] = useState<CloudStatusResponse | null>(null);
  const [projectTitle, setProjectTitle] = useState<string>('');
  const [cloudSession, setCloudSession] = useState<CloudProjectSession>({
    projectId: null,
    revision: 0,
    originalAssetId: null,
    savedSnapshot: null,
    savedTitle: '',
    savedWatermarkAssetId: null,
  });
  const [isSavingCloud, setIsSavingCloud] = useState<boolean>(false);
  const [saveStageLabel, setSaveStageLabel] = useState<string | null>(null);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [showCloudUnavailableInline, setShowCloudUnavailableInline] = useState<boolean>(false);
  const [conflictProject, setConflictProject] = useState<CloudProjectDto | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const overlayInputRef = useRef<HTMLInputElement | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const loadGuardRef = useRef(createGenerationGuard());
  const previewUrlRef = useRef<string | null>(null);
  const cropBaseUrlRef = useRef<string | null>(null);
  const exportResultRef = useRef<ProcessResult | null>(null);
  const sourceRef = useRef<DecodedSourceImage | null>(null);
  const overlayRegistryRef = useRef<Map<string, OverlayRegistryEntry>>(new Map());
  const pendingCreateIdempotencyKeyRef = useRef<string | null>(null);

  // Origin snapshot captured at pointer-down / text-focus to group continuous edits into 1 Undo step
  const gestureOriginRef = useRef<EditorSnapshot | null>(null);

  const snapshot = history.present;
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  // Resolve active watermark overlay entry from state mirror by snapshot.watermark.overlayAssetId
  const activeOverlayEntry = useMemo(() => {
    const id = snapshot.watermark.hasImageOverlay ? snapshot.watermark.overlayAssetId : null;
    if (!id) return null;
    return overlayEntries[id] ?? null;
  }, [snapshot.watermark.hasImageOverlay, snapshot.watermark.overlayAssetId, overlayEntries]);

  const activeOverlaySource = activeOverlayEntry?.source ?? null;

  const dims = useMemo(() => {
    if (!source) {
      return { width: 0, height: 0, geoWidth: 0, geoHeight: 0 };
    }
    return computeFinalEditorDimensions(source.width, source.height, snapshot);
  }, [source, snapshot]);

  // Genuine unsaved-changes detector (false when freshly loaded with no edits)
  const isDirty = useMemo(() => {
    if (!source) return false;
    const referenceSnapshot = cloudSession.projectId
      ? cloudSession.savedSnapshot
      : baselineSnapshot;
    const normalizedTitle = projectTitle.trim() || sanitizeBaseName(source.file.name);
    return hasUnsavedEditorChanges({
      hasSource: Boolean(source),
      currentSnapshot: snapshot,
      baselineSnapshot: referenceSnapshot,
      currentTitle: normalizedTitle,
      savedTitle: cloudSession.savedTitle,
      isCloudProject: Boolean(cloudSession.projectId),
    });
  }, [baselineSnapshot, cloudSession, projectTitle, snapshot, source]);

  // Register beforeunload ONLY when genuine unsaved edits exist
  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const clearExportResult = useCallback(() => {
    if (exportResultRef.current) {
      URL.revokeObjectURL(exportResultRef.current.url);
      exportResultRef.current = null;
    }
    setExportResult(null);
  }, []);

  const syncOverlayEntriesState = useCallback(() => {
    const next: Record<string, OverlayRegistryEntry> = {};
    for (const [key, val] of overlayRegistryRef.current.entries()) {
      next[key] = val;
    }
    setOverlayEntries(next);
  }, []);

  const releaseAllOverlays = useCallback(() => {
    for (const entry of overlayRegistryRef.current.values()) {
      releaseDecodedSource(entry.source);
    }
    overlayRegistryRef.current.clear();
    setOverlayEntries({});
  }, []);

  const gcUnreferencedOverlays = useCallback(
    (nextHistory: EditorHistoryState) => {
      const staleIds = findUnreferencedOverlayIds(overlayRegistryRef.current.keys(), nextHistory);
      if (staleIds.length === 0) return;
      for (const id of staleIds) {
        const entry = overlayRegistryRef.current.get(id);
        if (entry) {
          releaseDecodedSource(entry.source);
          overlayRegistryRef.current.delete(id);
        }
      }
      syncOverlayEntriesState();
    },
    [syncOverlayEntriesState]
  );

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
    setHistory((prev) => {
      const next = commitFromOriginSnapshot(prev, origin, prev.present);
      gcUnreferencedOverlays(next);
      return next;
    });
  }, [gcUnreferencedOverlays]);

  const commitSnapshot = useCallback(
    (updater: (prev: EditorSnapshot) => EditorSnapshot) => {
      flushPendingGesture();
      clearExportResult();
      setHistory((prev) => {
        const nextSnap = updater(prev.present);
        if (sourceRef.current) {
          const nextDims = computeFinalEditorDimensions(
            sourceRef.current.width,
            sourceRef.current.height,
            nextSnap
          );
          setWidthInput(String(nextDims.width));
          setHeightInput(String(nextDims.height));
        }
        const next = commitEditorHistory(prev, nextSnap);
        gcUnreferencedOverlays(next);
        return next;
      });
    },
    [clearExportResult, flushPendingGesture, gcUnreferencedOverlays]
  );

  // Fetch cloud service + auth status on mount and when auth changes
  useEffect(() => {
    let active = true;
    const refreshStatus = () => {
      void fetchCloudStatus()
        .then((res) => {
          if (active) setCloudStatus(res);
        })
        .catch(() => {
          // Non-blocking: guest editing works regardless of status endpoint
        });
    };
    refreshStatus();
    window.addEventListener('zunifyimage-auth-change', refreshStatus);
    return () => {
      active = false;
      window.removeEventListener('zunifyimage-auth-change', refreshStatus);
    };
  }, []);

  /**
   * Race-safe local photo loader guarded by monotonic generation counter + AbortSignal.
   * Rapid file replacement cancels the previous decode and disposes any stale decoded canvas.
   */
  const loadPhotoFile = useCallback(
    async (
      file: File,
      options?: {
        frameIndex?: number;
        keepMultiFrameConfirmed?: boolean;
        cloudAssetId?: string | null;
        restoredProject?: {
          project: CloudProjectDto;
          watermarkEntry?: { assetId: string; decoded: DecodedSourceImage } | null;
        } | null;
      }
    ) => {
      exportAbortRef.current?.abort();
      const { generation, signal } = loadGuardRef.current.begin();

      setIsLoadingFile(true);
      setErrorMessage(null);
      setConflictProject(null);
      clearExportResult();
      gestureOriginRef.current = null;

      try {
        const decoded = await inspectAndDecodeFile(file, {
          frameIndex: options?.frameIndex ?? 0,
          signal,
        });

        // Discard stale completion if user already picked a newer file
        if (!loadGuardRef.current.isCurrent(generation) || signal.aborted) {
          releaseDecodedSource(decoded);
          return;
        }

        if (sourceRef.current) {
          releaseDecodedSource(sourceRef.current);
        }
        releaseAllOverlays();

        sourceRef.current = decoded;
        setSource(decoded);

        const isMultiFrame = decoded.frameCount > 1;
        setMultiFramePendingConfirm(
          isMultiFrame && !options?.keepMultiFrameConfirmed && !options?.restoredProject
        );

        if (options?.restoredProject) {
          const { project, watermarkEntry } = options.restoredProject;
          if (watermarkEntry) {
            overlayRegistryRef.current.set(watermarkEntry.assetId, {
              source: watermarkEntry.decoded,
              cloudAssetId: watermarkEntry.assetId,
            });
            syncOverlayEntriesState();
          }

          const restoredSnap = deserializePersistedEditorState(
            project.editorState,
            watermarkEntry?.assetId ?? null
          );
          setHistory(createEditorHistory(restoredSnap));
          setBaselineSnapshot(restoredSnap);
          syncCropAndInputsFromSnapshot(decoded.width, decoded.height, restoredSnap, null);
          setProjectTitle(project.title);
          setCloudSession({
            projectId: project.id,
            revision: project.revision,
            originalAssetId: project.originalAssetId,
            savedSnapshot: restoredSnap,
            savedTitle: project.title,
            savedWatermarkAssetId: project.watermarkAssetId,
          });
          pendingCreateIdempotencyKeyRef.current = null;
          setActiveTab('crop');
        } else {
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
          setBaselineSnapshot(initialSnap);
          syncCropAndInputsFromSnapshot(decoded.width, decoded.height, initialSnap, null);
          const defaultTitle = sanitizeBaseName(file.name);
          setProjectTitle(defaultTitle);
          setCloudSession({
            projectId: null,
            revision: 0,
            originalAssetId: options?.cloudAssetId ?? null,
            savedSnapshot: null,
            savedTitle: '',
            savedWatermarkAssetId: null,
          });
          pendingCreateIdempotencyKeyRef.current = null;
          setActiveTab('crop');
        }
      } catch (err) {
        if (!loadGuardRef.current.isCurrent(generation)) return;
        if (err instanceof PipelineError && err.code === 'CANCELLED') return;
        setErrorMessage(formatPipelineError(err));
      } finally {
        if (loadGuardRef.current.isCurrent(generation)) {
          setIsLoadingFile(false);
          setLoadingCloudLabel(null);
        }
      }
    },
    [
      clearExportResult,
      formatPipelineError,
      releaseAllOverlays,
      syncCropAndInputsFromSnapshot,
      syncOverlayEntriesState,
    ]
  );

  // Reopen saved cloud project by ID (?project=<id>)
  const reopenSavedProject = useCallback(
    async (projectId: string) => {
      setIsLoadingFile(true);
      setLoadingCloudLabel(ed.loadingProject);
      setErrorMessage(null);
      try {
        const project = await fetchUserProject(projectId);
        if (!project.originalAsset) {
          throw new Error('Original image asset is missing for this project.');
        }

        const originalFile = await downloadPrivateAssetAsFile({
          assetId: project.originalAssetId,
          filename: project.originalAsset.originalFilename,
          mimeType: project.originalAsset.detectedMime,
        });

        let watermarkEntry: { assetId: string; decoded: DecodedSourceImage } | null = null;
        if (project.watermarkAssetId && project.watermarkAsset) {
          const wmFile = await downloadPrivateAssetAsFile({
            assetId: project.watermarkAssetId,
            filename: project.watermarkAsset.originalFilename,
            mimeType: project.watermarkAsset.detectedMime,
          });
          const decodedWm = await inspectAndDecodeFile(wmFile);
          watermarkEntry = { assetId: project.watermarkAssetId, decoded: decodedWm };
        }

        await loadPhotoFile(originalFile, {
          cloudAssetId: project.originalAssetId,
          restoredProject: { project, watermarkEntry },
        });
      } catch (err) {
        setIsLoadingFile(false);
        setLoadingCloudLabel(null);
        setErrorMessage(err instanceof Error ? err.message : 'Could not open saved project.');
      }
    },
    [ed.loadingProject, loadPhotoFile]
  );

  // Open existing private library asset (?asset=<id>) into a new editing session
  const openLibraryAsset = useCallback(
    async (assetId: string) => {
      setIsLoadingFile(true);
      setLoadingCloudLabel(ed.loadingProject);
      setErrorMessage(null);
      try {
        const asset = await fetchUserAsset(assetId);
        const file = await downloadPrivateAssetAsFile({
          assetId: asset.id,
          filename: asset.originalFilename,
          mimeType: asset.detectedMime,
        });
        await loadPhotoFile(file, { cloudAssetId: asset.id });
      } catch (err) {
        setIsLoadingFile(false);
        setLoadingCloudLabel(null);
        setErrorMessage(err instanceof Error ? err.message : 'Could not load image from My Images.');
      }
    },
    [ed.loadingProject, loadPhotoFile]
  );

  // Auto-load handed-off file from "Continue editing" / "Seguir editando" in memory
  useEffect(() => {
    if (!initialFile) return;
    const timer = window.setTimeout(() => {
      void loadPhotoFile(initialFile);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialFile, loadPhotoFile]);

  // Auto-load saved project (?project=<id>) or library image (?asset=<id>) on mount
  useEffect(() => {
    if (initialFile) return;
    const params = new URLSearchParams(window.location.search);
    const projectId = params.get('project');
    const assetId = params.get('asset');
    if (!projectId && !assetId) return;
    const timer = window.setTimeout(() => {
      if (projectId) {
        void reopenSavedProject(projectId);
      } else if (assetId) {
        void openLibraryAsset(assetId);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialFile, openLibraryAsset, reopenSavedProject]);

  // Clipboard paste support
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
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

  // Cleanup canvases, overlay registry, and object URLs on unmount
  useEffect(() => {
    const guard = loadGuardRef.current;
    const overlayMap = overlayRegistryRef.current;
    return () => {
      guard.invalidate();
      exportAbortRef.current?.abort();
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      if (cropBaseUrlRef.current) URL.revokeObjectURL(cropBaseUrlRef.current);
      if (exportResultRef.current) URL.revokeObjectURL(exportResultRef.current.url);
      if (sourceRef.current) releaseDecodedSource(sourceRef.current);
      for (const entry of overlayMap.values()) {
        releaseDecodedSource(entry.source);
      }
      overlayMap.clear();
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
          activeOverlaySource?.canvas ?? null,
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
  }, [source, snapshot, activeOverlaySource]);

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
    // Keep overlays in registry until no longer referenced by Undo history!
    setHistory((prev) => {
      const next = commitEditorHistory(prev, fresh);
      gcUnreferencedOverlays(next);
      return next;
    });
    syncCropAndInputsFromSnapshot(
      sourceRef.current.width,
      sourceRef.current.height,
      fresh,
      null
    );
  }, [clearExportResult, flushPendingGesture, gcUnreferencedOverlays, syncCropAndInputsFromSnapshot]);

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
    setHistory((prev) => {
      const next = commitEditorHistory(prev, nextSnap);
      gcUnreferencedOverlays(next);
      return next;
    });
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
    setHistory((prev) => {
      const next = commitEditorHistory(prev, nextSnap);
      gcUnreferencedOverlays(next);
      return next;
    });
    setDraftCropRect({ x: 0, y: 0, width: nextDims.geoWidth, height: nextDims.geoHeight });
    setCropAspect(null);
    setWidthInput(String(nextDims.width));
    setHeightInput(String(nextDims.height));
  };

  const handleFlip = (axis: 'h' | 'v') => {
    if (!source) return;
    const nextSnap = applyFlipStep(history.present, axis);
    flushPendingGesture();
    clearExportResult();
    setHistory((prev) => {
      const next = commitEditorHistory(prev, nextSnap);
      gcUnreferencedOverlays(next);
      return next;
    });
  };

  const requestReplacePhoto = (file?: File) => {
    if (isDirty) {
      setPendingDestructiveAction({ type: 'replace-file', file });
      return;
    }
    if (file) {
      void loadPhotoFile(file);
    } else {
      fileInputRef.current?.click();
    }
  };

  const requestExitHandoff = () => {
    if (!onExitHandoff) return;
    if (isDirty) {
      setPendingDestructiveAction({ type: 'exit-handoff' });
      return;
    }
    onExitHandoff();
  };

  const confirmDestructiveAction = () => {
    const action = pendingDestructiveAction;
    setPendingDestructiveAction(null);
    if (!action) return;
    if (action.type === 'exit-handoff') {
      onExitHandoff?.();
    } else if (action.file) {
      void loadPhotoFile(action.file);
    } else {
      fileInputRef.current?.click();
    }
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

  // Bug A fix: store every decoded watermark overlay in overlayRegistryRef keyed by unique ID
  // so Logo A -> Logo B -> Undo restores Logo A visually & on export, and Redo restores Logo B!
  const handleSelectOverlayLogo = async (file: File) => {
    try {
      const decoded = await inspectAndDecodeFile(file);
      const localOverlayId = generateClientId('wm-local');
      overlayRegistryRef.current.set(localOverlayId, {
        source: decoded,
        cloudAssetId: null,
      });
      syncOverlayEntriesState();

      commitSnapshot((prev) => ({
        ...prev,
        watermark: {
          ...prev.watermark,
          hasImageOverlay: true,
          overlayAssetId: localOverlayId,
        },
      }));
    } catch (err) {
      setErrorMessage(formatPipelineError(err));
    }
  };

  const handleRemoveOverlayLogo = () => {
    // Do NOT release the decoded overlay here because Undo can still restore it!
    // Unreferenced overlays are released automatically by gcUnreferencedOverlays.
    commitSnapshot((prev) => ({
      ...prev,
      watermark: {
        ...prev.watermark,
        hasImageOverlay: false,
        overlayAssetId: null,
      },
    }));
  };

  // Explicit Save Project / Save as new project flow (never uploads automatically in guest mode)
  const executeCloudSave = useCallback(
    async (mode: 'save' | 'save-as-new') => {
      if (!sourceRef.current || isSavingCloud) return;
      flushPendingGesture();

      // Refresh cloud status if unknown
      let status = cloudStatus;
      if (!status) {
        try {
          status = await fetchCloudStatus();
          setCloudStatus(status);
        } catch {
          status = null;
        }
      }

      if (!status || !status.services.allConfigured) {
        setShowCloudUnavailableInline(true);
        return;
      }

      if (!status.authenticated) {
        setShowAuthModal(true);
        return;
      }

      setShowCloudUnavailableInline(false);
      setConflictProject(null);
      setIsSavingCloud(true);
      setErrorMessage(null);

      try {
        const currentSource = sourceRef.current;
        let originalAssetId = cloudSession.originalAssetId;

        // Upload original image privately ONLY on first save (or when original isn't in cloud yet)
        if (!originalAssetId) {
          setSaveStageLabel(ed.uploadingAssets);
          let previewBlob: Blob | null = null;
          if (currentSource.signature.format === 'heic') {
            previewBlob = await new Promise<Blob | null>((resolve) => {
              currentSource.canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.85);
            });
          }
          const uploadedOrig = await uploadPrivateAsset({
            file: currentSource.file,
            purpose: 'original',
            width: currentSource.width,
            height: currentSource.height,
            hasTransparency: currentSource.hasTransparency,
            previewBlob,
            idempotencyKey: generateClientId('orig'),
            onProgress: (pct) => {
              setSaveStageLabel(`${ed.uploadingAssets} (${pct}%)`);
            },
          });
          originalAssetId = uploadedOrig.id;
          // Immediately cache uploaded originalAssetId so if watermark upload or project save fails,
          // retrying Save Project reuses the already-persisted original without re-uploading it!
          setCloudSession((prev) => ({
            ...prev,
            originalAssetId: uploadedOrig.id,
          }));
        }

        // Upload active image watermark ONLY if active and not yet uploaded to cloud
        let watermarkCloudAssetId: string | null = null;
        const currentSnap = history.present;
        if (currentSnap.watermark.hasImageOverlay && currentSnap.watermark.overlayAssetId) {
          const entry = overlayRegistryRef.current.get(currentSnap.watermark.overlayAssetId);
          if (entry) {
            if (entry.cloudAssetId) {
              watermarkCloudAssetId = entry.cloudAssetId;
            } else {
              setSaveStageLabel(ed.uploadingAssets);
              // If user picked an SVG watermark locally, rasterize to PNG for safe private cloud storage
              let fileToUpload = entry.source.file;
              if (entry.source.signature.format === 'svg') {
                const pngBlob = await new Promise<Blob | null>((resolve) => {
                  entry.source.canvas.toBlob((b) => resolve(b), 'image/png');
                });
                if (!pngBlob) {
                  throw new Error('Could not prepare watermark overlay for cloud storage.');
                }
                fileToUpload = new File([pngBlob], `${sanitizeBaseName(entry.source.file.name)}.png`, {
                  type: 'image/png',
                });
              }
              const uploadedWm = await uploadPrivateAsset({
                file: fileToUpload,
                purpose: 'watermark',
                width: entry.source.width,
                height: entry.source.height,
                hasTransparency: entry.source.hasTransparency,
                idempotencyKey: generateClientId('wm'),
                onProgress: (pct) => {
                  setSaveStageLabel(`${ed.uploadingAssets} (${pct}%)`);
                },
              });
              entry.cloudAssetId = uploadedWm.id;
              watermarkCloudAssetId = uploadedWm.id;
            }
          }
        }

        setSaveStageLabel(ed.savingProject);
        const normalizedTitle =
          projectTitle.trim() || sanitizeBaseName(currentSource.file.name) || ed.projectTitlePlaceholder;
        const serializedState = serializeEditorSnapshot(currentSnap, watermarkCloudAssetId);

        let savedProject: CloudProjectDto;
        if (mode === 'save' && cloudSession.projectId) {
          savedProject = await updateCloudProject(cloudSession.projectId, {
            title: normalizedTitle,
            originalAssetId,
            watermarkAssetId: watermarkCloudAssetId,
            editorState: serializedState,
            expectedRevision: cloudSession.revision,
          });
        } else {
          const idempotencyKey =
            mode === 'save-as-new'
              ? generateClientId('proj')
              : (pendingCreateIdempotencyKeyRef.current ?? generateClientId('proj'));
          pendingCreateIdempotencyKeyRef.current = idempotencyKey;

          savedProject = await createCloudProject({
            title: normalizedTitle,
            originalAssetId,
            watermarkAssetId: watermarkCloudAssetId,
            editorState: serializedState,
            idempotencyKey,
          });
          pendingCreateIdempotencyKeyRef.current = null;
        }

        // Update URL quietly with ?project=<id> so refreshing or bookmarking reopens the project
        if (typeof window !== 'undefined') {
          const url = new URL(window.location.href);
          url.searchParams.set('project', savedProject.id);
          url.searchParams.delete('asset');
          window.history.replaceState({}, '', url.toString());
        }

        setProjectTitle(savedProject.title);
        setCloudSession({
          projectId: savedProject.id,
          revision: savedProject.revision,
          originalAssetId: savedProject.originalAssetId,
          savedSnapshot: currentSnap,
          savedTitle: savedProject.title,
          savedWatermarkAssetId: savedProject.watermarkAssetId,
        });
      } catch (err) {
        if (err instanceof CloudApiError) {
          if (err.status === 409 && err.code === 'REVISION_CONFLICT') {
            const latest = (err.data?.currentProject as CloudProjectDto | undefined) ?? null;
            setConflictProject(latest);
            return;
          }
          if (err.status === 401) {
            setShowAuthModal(true);
            return;
          }
          if (err.code === 'STORAGE_QUOTA_EXCEEDED') {
            setErrorMessage(
              tool.locale === 'es'
                ? 'Esta subida supera el límite de almacenamiento configurado para tu cuenta.'
                : 'This upload exceeds your configured account storage limit.'
            );
            return;
          }
          if (err.code === 'FILE_TOO_LARGE' || err.status === 413) {
            setErrorMessage(err.message);
            return;
          }
          if (err.status === 503) {
            setShowCloudUnavailableInline(true);
            return;
          }
        }
        setErrorMessage(err instanceof Error ? err.message : 'Could not save project.');
      } finally {
        setIsSavingCloud(false);
        setSaveStageLabel(null);
      }
    },
    [
      cloudSession,
      cloudStatus,
      ed.projectTitlePlaceholder,
      ed.savingProject,
      ed.uploadingAssets,
      flushPendingGesture,
      history.present,
      isSavingCloud,
      projectTitle,
      tool.locale,
    ]
  );

  const handleExport = async () => {
    if (!source || multiFramePendingConfirm) return;
    flushPendingGesture();
    exportAbortRef.current?.abort();
    const controller = new AbortController();
    exportAbortRef.current = controller;

    setIsExporting(true);
    setErrorMessage(null);
    clearExportResult();

    try {
      const res = await exportEditorImage(
        source,
        history.present,
        activeOverlaySource?.canvas ?? null,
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
    { id: 'rotate', label: ed2.tabTransform, icon: RotateCw },
    { id: 'resize', label: ed.tabResize, icon: Scaling },
    { id: 'adjust', label: ed2.tabAdjust, icon: SlidersHorizontal },
    { id: 'canvas', label: ed2.tabCanvas, icon: Frame },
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
            {cloudSession.projectId
              ? ed.reopenNotice
              : sourceToolName
                ? ed.continuedFromNotice.replace('{tool}', sourceToolName)
                : w.localOnlyNotice}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {onExitHandoff && sourceToolName ? (
            <button
              type="button"
              onClick={requestExitHandoff}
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

      {/* Inline Cloud Unavailable Notice (shown only when user clicks Save Project without credentials) */}
      {showCloudUnavailableInline && (
        <CloudUnavailableNotice
          locale={tool.locale}
          missingVariables={cloudStatus?.services.missingVariables ?? []}
          compact
        />
      )}

      {/* Optimistic Concurrency Revision Conflict Banner */}
      {conflictProject && (
        <div
          role="alert"
          data-testid="editor-revision-conflict"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 space-y-3 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-100"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold">{ed.conflictTitle}</p>
              <p className="text-xs leading-relaxed">{ed.conflictBody}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void reopenSavedProject(conflictProject.id)}
              className="inline-flex h-9 items-center rounded-md bg-amber-700 px-3 text-xs font-semibold text-white hover:bg-amber-800"
            >
              {ed.conflictReloadLatest}
            </button>
            <button
              type="button"
              onClick={() => void executeCloudSave('save-as-new')}
              className="inline-flex h-9 items-center rounded-md border border-amber-400 bg-white px-3 text-xs font-semibold text-amber-950 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-100"
            >
              {ed.conflictSaveAsNew}
            </button>
          </div>
        </div>
      )}

      {/* Error Alert */}
      {errorMessage && (
        <div
          role="alert"
          data-testid="editor-error"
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
            {isLoadingFile ? (loadingCloudLabel || w.processing) : w.dropTitle}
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
          {/* Multi-frame GIF / multi-image HEIC explicit warning + frame selection */}
          {multiFramePendingConfirm && source.frameCount > 1 && (
            <div
              role="alert"
              data-testid="editor-multiframe-warning"
              className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 space-y-3 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-100"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-semibold">
                    {ed.multiFrameWarningTitle.replace('{frames}', String(source.frameCount))}
                  </p>
                  <p className="text-xs leading-relaxed">{ed.multiFrameWarningBody}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {source.signature.format === 'heic' && (
                  <label className="inline-flex items-center gap-2 text-xs font-semibold">
                    <span>{w.frameSelectLabel}:</span>
                    <select
                      value={source.selectedFrameIndex}
                      onChange={(e) =>
                        void loadPhotoFile(source.file, {
                          frameIndex: Number(e.target.value),
                          keepMultiFrameConfirmed: false,
                        })
                      }
                      className="h-8 rounded-md border border-amber-400 bg-white px-2 text-xs text-slate-900 dark:border-amber-700 dark:bg-slate-900 dark:text-white"
                    >
                      {Array.from({ length: source.frameCount }, (_, i) => (
                        <option key={i} value={i}>
                          #{i + 1}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <button
                  type="button"
                  data-testid="editor-multiframe-continue"
                  onClick={() => setMultiFramePendingConfirm(false)}
                  className="inline-flex h-9 items-center rounded-md bg-amber-700 px-3.5 text-xs font-semibold text-white hover:bg-amber-800"
                >
                  {ed.multiFrameContinue.replace('{frame}', String(source.selectedFrameIndex + 1))}
                </button>
                <button
                  type="button"
                  data-testid="editor-multiframe-replace"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-9 items-center rounded-md border border-amber-400 bg-white px-3.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-100"
                >
                  {ed.multiFrameReplace}
                </button>
              </div>
            </div>
          )}

          {/* Session Info + Project Save Bar + History Actions */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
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
                  onClick={() => requestReplacePhoto()}
                  data-testid="editor-replace-photo"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{w.replaceFile}</span>
                </button>
              </div>
            </div>

            {/* Project Title & Explicit Cloud Save Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              <div className="flex min-w-[200px] flex-1 items-center gap-2">
                <label htmlFor="editor-project-title" className="sr-only">
                  {ed.projectTitleLabel}
                </label>
                <input
                  id="editor-project-title"
                  type="text"
                  maxLength={120}
                  value={projectTitle}
                  placeholder={ed.projectTitlePlaceholder}
                  onChange={(e) => setProjectTitle(e.target.value)}
                  className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-950 focus:border-sky-600 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                {(cloudSession.projectId || isDirty) && (
                  <span
                    data-testid="editor-save-status"
                    className={`shrink-0 text-[11px] font-semibold ${
                      isDirty
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {isDirty
                      ? ed.unsavedChanges
                      : ed.savedStatus.replace('{rev}', String(cloudSession.revision))}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isSavingCloud}
                  onClick={() => void executeCloudSave('save')}
                  data-testid="editor-save-project"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
                >
                  {isSavingCloud ? (
                    <CloudUpload className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
                  ) : (
                    <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{isSavingCloud ? (saveStageLabel || ed.savingProject) : ed.saveProject}</span>
                </button>

                {cloudSession.projectId && (
                  <button
                    type="button"
                    disabled={isSavingCloud}
                    onClick={() => void executeCloudSave('save-as-new')}
                    data-testid="editor-save-as-new"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <CopyPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{ed.saveAsNewProject}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Main Responsive Workspace: Desktop side-by-side (7/5), Mobile preview above toolbar */}
          <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
            {/* Upgraded Preview Canvas Pane (Zoom In/Out/Fit, Compare Before/After, Checkerboard, Fullscreen) */}
            <EditorPreviewStage
              locale={tool.locale}
              activeTab={activeTab}
              sourceFileName={source.file.name}
              originalPreviewUrl={source.previewUrl}
              previewUrl={previewUrl}
              cropBaseUrl={cropBaseUrl}
              geoWidth={dims.geoWidth}
              geoHeight={dims.geoHeight}
              draftCropRect={draftCropRect}
              cropAspect={cropAspect}
              appliedStepsCount={snapshot.geometrySteps.length}
              onChangeCropRect={setDraftCropRect}
              isFullscreen={isFullscreen}
              onToggleFullscreen={() => setIsFullscreen((v) => !v)}
            />

            {/* Controls Pane (Right side on desktop, accessible 7-tab toolbar + panel below preview on mobile) */}
            <div className="min-w-0 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
              {/* Accessible 7-Tab Toolbar */}
              <div
                role="tablist"
                aria-label={ed.tabsLabel}
                className="flex overflow-x-auto border-b border-slate-200 dark:border-slate-800"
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
                      className={`flex min-w-max flex-1 shrink-0 flex-col items-center justify-center gap-1 border-b-2 px-2.5 py-2.5 text-[11px] font-semibold transition-colors ${
                        selected
                          ? 'border-sky-700 bg-sky-50/70 text-sky-800 dark:border-sky-400 dark:bg-sky-950/30 dark:text-sky-300'
                          : 'border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="whitespace-nowrap">{t.label}</span>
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

                {/* 2. TRANSFORM TAB (Rotate ±90°, Flip H/V, Custom Angle + Edge Behavior) */}
                {activeTab === 'rotate' && (
                  <div className="space-y-4">
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {ed.rotateHint}
                    </p>

                    <div className="grid grid-cols-2 gap-2.5">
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
                      <button
                        type="button"
                        onClick={() => handleFlip('h')}
                        data-testid="editor-flip-horizontal"
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-900 hover:border-sky-600 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:border-sky-400"
                      >
                        <FlipHorizontal2 className="h-4 w-4 text-sky-700 dark:text-sky-400" aria-hidden="true" />
                        <span>{ed2.flipHorizontal}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFlip('v')}
                        data-testid="editor-flip-vertical"
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-900 hover:border-sky-600 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:border-sky-400"
                      >
                        <FlipVertical2 className="h-4 w-4 text-sky-700 dark:text-sky-400" aria-hidden="true" />
                        <span>{ed2.flipVertical}</span>
                      </button>
                    </div>

                    {/* Custom Rotation Angle (-180..180) */}
                    <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <label
                          htmlFor="editor-custom-angle"
                          className="font-semibold text-slate-700 dark:text-slate-300"
                        >
                          {ed2.customAngleLabel}
                        </label>
                        <div className="flex items-center gap-2">
                          <span
                            data-testid="editor-custom-angle-readout"
                            className="font-mono text-slate-600 tabular-nums dark:text-slate-400"
                          >
                            {snapshot.customRotation.angle}°
                          </span>
                          {snapshot.customRotation.angle !== 0 && (
                            <button
                              type="button"
                              data-testid="editor-reset-angle"
                              onClick={() =>
                                commitSnapshot((prev) => ({
                                  ...prev,
                                  customRotation: { ...prev.customRotation, angle: 0 },
                                }))
                              }
                              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                            >
                              <RotateCcw className="h-3 w-3" aria-hidden="true" />
                              <span>{ed2.resetAngle}</span>
                            </button>
                          )}
                        </div>
                      </div>
                      <input
                        id="editor-custom-angle"
                        data-testid="editor-custom-angle"
                        type="range"
                        min={-180}
                        max={180}
                        step={1}
                        value={snapshot.customRotation.angle}
                        onPointerDown={beginGesture}
                        onPointerUp={endGesture}
                        onBlur={endGesture}
                        onChange={(e) => {
                          const angle = Number(e.target.value);
                          updateDuringGesture((prev) => ({
                            ...prev,
                            customRotation: { ...prev.customRotation, angle },
                          }));
                        }}
                        className="w-full accent-sky-700 dark:accent-sky-400"
                      />

                      <div className="space-y-1.5 pt-1">
                        <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                          {ed2.edgeBehaviorLabel}
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          {(['expand', 'crop'] as const).map((behavior) => {
                            const selected = snapshot.customRotation.edgeBehavior === behavior;
                            return (
                              <button
                                key={behavior}
                                type="button"
                                data-testid={`editor-rotate-edge-${behavior}`}
                                onClick={() =>
                                  commitSnapshot((prev) => ({
                                    ...prev,
                                    customRotation: { ...prev.customRotation, edgeBehavior: behavior },
                                  }))
                                }
                                className={`h-9 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                                  selected
                                    ? 'border-sky-700 bg-sky-700 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950'
                                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                                }`}
                              >
                                {behavior === 'expand' ? ed2.edgeExpand : ed2.edgeCrop}
                              </button>
                            );
                          })}
                        </div>
                      </div>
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

                {/* 4. ADJUST TAB (Brightness, Contrast, Saturation, Grayscale, Sepia, Blur, Sharpen + Individual Resets) */}
                {activeTab === 'adjust' && (
                  <EditorAdjustPanel
                    locale={tool.locale}
                    adjustments={snapshot.adjustments}
                    beginGesture={beginGesture}
                    updateDuringGesture={updateDuringGesture}
                    endGesture={endGesture}
                    commitSnapshot={commitSnapshot}
                  />
                )}

                {/* 5. CANVAS TAB (Rounded Corners, Background Color, Transparent Background, Canvas Expansion) */}
                {activeTab === 'canvas' && (
                  <EditorCanvasPanel
                    locale={tool.locale}
                    canvas={snapshot.canvas}
                    exportFormat={snapshot.exportSettings.format}
                    beginGesture={beginGesture}
                    updateDuringGesture={updateDuringGesture}
                    endGesture={endGesture}
                    commitSnapshot={commitSnapshot}
                  />
                )}

                {/* 6. WATERMARK TAB */}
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

                    {/* Optional Image/Logo Watermark (keyed by overlayAssetId so Undo/Redo restores previous logos) */}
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
                        {activeOverlaySource && (
                          <button
                            type="button"
                            onClick={handleRemoveOverlayLogo}
                            data-testid="editor-remove-overlay"
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 text-xs font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{ed.watermarkRemoveOverlay}</span>
                          </button>
                        )}
                      </div>
                      {activeOverlaySource && (
                        <p
                          data-testid="editor-active-overlay-name"
                          className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400"
                        >
                          {activeOverlaySource.file.name} ({activeOverlaySource.width} ×{' '}
                          {activeOverlaySource.height} px)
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
                          disabled={multiFramePendingConfirm}
                          onClick={() => void handleExport()}
                          data-testid="editor-export-button"
                          className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                        >
                          {ed.exportButton}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => exportAbortRef.current?.abort()}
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

      {/* Unsaved Changes Confirmation Modal */}
      {pendingDestructiveAction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="editor-unsaved-modal-title"
          data-testid="editor-unsaved-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <div className="space-y-1">
                <h3
                  id="editor-unsaved-modal-title"
                  className="text-base font-bold text-slate-950 dark:text-white"
                >
                  {ed2.unsavedModalTitle}
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {ed2.unsavedModalBody}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                data-testid="editor-unsaved-stay"
                onClick={() => setPendingDestructiveAction(null)}
                className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {ed2.unsavedStayButton}
              </button>
              <button
                type="button"
                data-testid="editor-unsaved-discard"
                onClick={confirmDestructiveAction}
                className="inline-flex h-9 items-center rounded-lg bg-rose-700 px-3.5 text-xs font-semibold text-white hover:bg-rose-800"
              >
                {ed2.unsavedDiscardButton}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inline Guest -> Authenticated Modal (preserves photo & edits in memory) */}
      {showAuthModal && (
        <InlineEditorAuthModal
          locale={tool.locale}
          onClose={() => setShowAuthModal(false)}
          onAuthenticated={() => {
            setShowAuthModal(false);
            void fetchCloudStatus().then((res) => {
              setCloudStatus(res);
              if (res.authenticated) {
                void executeCloudSave('save');
              }
            });
          }}
        />
      )}
    </div>
  );
}
