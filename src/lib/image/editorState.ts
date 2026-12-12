import { z } from 'zod';
import {
  clampCropRect,
  computeRotatedDimensions,
  type Rect,
  type WatermarkAnchor,
} from './geometry';
import { extensionForOutputFormat, sanitizeBaseName } from './signatures';

export type EditorTab =
  | 'crop'
  | 'rotate'
  | 'resize'
  | 'adjust'
  | 'canvas'
  | 'watermark'
  | 'export';

export type EditorExportFormat = 'image/jpeg' | 'image/png' | 'image/webp';

export const EDITOR_STATE_SCHEMA_VERSION = 2;

export type EditorGeometryStep =
  | { type: 'crop'; rect: Rect }
  | { type: 'rotate'; delta: 90 | -90 }
  | { type: 'flip'; axis: 'h' | 'v' };

export interface EditorCustomRotation {
  angle: number; // -180..180
  edgeBehavior: 'expand' | 'crop';
}

export interface EditorAdjustments {
  brightness: number; // 20..200 (default 100)
  contrast: number; // 20..200 (default 100)
  saturation: number; // 0..200 (default 100)
  grayscale: number; // 0..100 (default 0)
  sepia: number; // 0..100 (default 0)
  blur: number; // 0..20 (default 0)
  sharpen: number; // 0..100 (default 0)
}

export interface EditorCanvasSettings {
  cornerRadius: number; // 0..300
  padTop: number; // 0..500
  padRight: number; // 0..500
  padBottom: number; // 0..500
  padLeft: number; // 0..500
  backgroundColor: string;
  transparentBackground: boolean;
}

export interface EditorSnapshot {
  geometrySteps: EditorGeometryStep[];
  customRotation: EditorCustomRotation;
  resize: {
    enabled: boolean;
    width: number;
    height: number;
    lockAspect: boolean;
  };
  adjustments: EditorAdjustments;
  canvas: EditorCanvasSettings;
  watermark: {
    text: string;
    color: string;
    opacity: number; // 5..100
    scale: number; // 5..60 (% of short edge)
    margin: number; // px relative to output short edge
    anchor: WatermarkAnchor;
    hasImageOverlay: boolean;
    /** Stable identifier for the watermark image in the editor overlay registry (local or cloud asset ID). */
    overlayAssetId: string | null;
  };
  exportSettings: {
    format: EditorExportFormat;
    quality: number; // 10..100
    backgroundColor: string;
  };
}

export interface EditorHistoryState {
  past: EditorSnapshot[];
  present: EditorSnapshot;
  future: EditorSnapshot[];
}

export const EDITOR_MIN_DIM = 16;
export const EDITOR_MAX_DIM = 8000;
const MAX_HISTORY_ENTRIES = 40;

export const DEFAULT_CUSTOM_ROTATION: EditorCustomRotation = {
  angle: 0,
  edgeBehavior: 'expand',
};

export const DEFAULT_EDITOR_ADJUSTMENTS: EditorAdjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  grayscale: 0,
  sepia: 0,
  blur: 0,
  sharpen: 0,
};

export const DEFAULT_EDITOR_CANVAS: EditorCanvasSettings = {
  cornerRadius: 0,
  padTop: 0,
  padRight: 0,
  padBottom: 0,
  padLeft: 0,
  backgroundColor: '#ffffff',
  transparentBackground: false,
};

const watermarkAnchorSchema = z.enum([
  'top-left',
  'top-center',
  'top-right',
  'middle-left',
  'center',
  'middle-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
]);

const hexColorSchema = z
  .string()
  .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Expected hex color')
  .default('#ffffff');

const rectSchema = z.object({
  x: z.number().int().min(0).max(EDITOR_MAX_DIM * 2),
  y: z.number().int().min(0).max(EDITOR_MAX_DIM * 2),
  width: z.number().int().min(1).max(EDITOR_MAX_DIM * 2),
  height: z.number().int().min(1).max(EDITOR_MAX_DIM * 2),
});

const geometryStepSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('crop'),
    rect: rectSchema,
  }),
  z.object({
    type: z.literal('rotate'),
    delta: z.union([z.literal(90), z.literal(-90)]),
  }),
  z.object({
    type: z.literal('flip'),
    axis: z.enum(['h', 'v']),
  }),
]);

const customRotationSchema = z
  .object({
    angle: z.number().min(-180).max(180).default(0),
    edgeBehavior: z.enum(['expand', 'crop']).default('expand'),
  })
  .default(DEFAULT_CUSTOM_ROTATION);

const adjustmentsSchema = z
  .object({
    brightness: z.number().min(20).max(200).default(100),
    contrast: z.number().min(20).max(200).default(100),
    saturation: z.number().min(0).max(200).default(100),
    grayscale: z.number().min(0).max(100).default(0),
    sepia: z.number().min(0).max(100).default(0),
    blur: z.number().min(0).max(20).default(0),
    sharpen: z.number().min(0).max(100).default(0),
  })
  .default(DEFAULT_EDITOR_ADJUSTMENTS);

const canvasSettingsSchema = z
  .object({
    cornerRadius: z.number().int().min(0).max(300).default(0),
    padTop: z.number().int().min(0).max(500).default(0),
    padRight: z.number().int().min(0).max(500).default(0),
    padBottom: z.number().int().min(0).max(500).default(0),
    padLeft: z.number().int().min(0).max(500).default(0),
    backgroundColor: hexColorSchema,
    transparentBackground: z.boolean().default(false),
  })
  .default(DEFAULT_EDITOR_CANVAS);

export const editorSnapshotSchema = z.object({
  geometrySteps: z.array(geometryStepSchema).max(150),
  customRotation: customRotationSchema,
  resize: z.object({
    enabled: z.boolean(),
    width: z.number().int().min(EDITOR_MIN_DIM).max(EDITOR_MAX_DIM),
    height: z.number().int().min(EDITOR_MIN_DIM).max(EDITOR_MAX_DIM),
    lockAspect: z.boolean(),
  }),
  adjustments: adjustmentsSchema,
  canvas: canvasSettingsSchema,
  watermark: z.object({
    text: z.string().max(160),
    color: hexColorSchema,
    opacity: z.number().int().min(5).max(100),
    scale: z.number().int().min(5).max(60),
    margin: z.number().int().min(0).max(400),
    anchor: watermarkAnchorSchema,
    hasImageOverlay: z.boolean(),
    overlayAssetId: z.string().max(128).nullable().optional().default(null),
  }),
  exportSettings: z.object({
    format: z.enum(['image/jpeg', 'image/png', 'image/webp']),
    quality: z.number().int().min(10).max(100),
    backgroundColor: hexColorSchema,
  }),
});

export const persistedEditorStateSchema = editorSnapshotSchema.extend({
  schemaVersion: z.number().int().min(1).max(10).default(EDITOR_STATE_SCHEMA_VERSION),
});

export type ValidatedPersistedEditorState = z.infer<typeof persistedEditorStateSchema>;

export function serializeEditorSnapshot(
  snapshot: EditorSnapshot,
  persistedOverlayAssetId: string | null = snapshot.watermark.overlayAssetId
): ValidatedPersistedEditorState {
  const normalized: ValidatedPersistedEditorState = {
    schemaVersion: EDITOR_STATE_SCHEMA_VERSION,
    geometrySteps: snapshot.geometrySteps.map((step) => {
      if (step.type === 'crop') {
        return { type: 'crop', rect: { ...step.rect } };
      }
      if (step.type === 'rotate') {
        return { type: 'rotate', delta: step.delta };
      }
      return { type: 'flip', axis: step.axis };
    }),
    customRotation: { ...snapshot.customRotation },
    resize: { ...snapshot.resize },
    adjustments: { ...snapshot.adjustments },
    canvas: { ...snapshot.canvas },
    watermark: {
      ...snapshot.watermark,
      hasImageOverlay: Boolean(snapshot.watermark.hasImageOverlay && persistedOverlayAssetId),
      overlayAssetId: snapshot.watermark.hasImageOverlay ? persistedOverlayAssetId : null,
    },
    exportSettings: { ...snapshot.exportSettings },
  };
  return persistedEditorStateSchema.parse(normalized);
}

/**
 * Backward-compatible deserializer supporting both v1 and v2 persisted snapshots.
 */
export function deserializePersistedEditorState(
  raw: unknown,
  fallbackOverlayAssetId: string | null = null
): EditorSnapshot {
  const parsed = persistedEditorStateSchema.parse(raw);
  const resolvedOverlayId = parsed.watermark.hasImageOverlay
    ? parsed.watermark.overlayAssetId ?? fallbackOverlayAssetId
    : null;

  return {
    geometrySteps: parsed.geometrySteps,
    customRotation: parsed.customRotation,
    resize: parsed.resize,
    adjustments: parsed.adjustments,
    canvas: {
      ...parsed.canvas,
      backgroundColor: parsed.canvas.backgroundColor || parsed.exportSettings.backgroundColor,
    },
    watermark: {
      ...parsed.watermark,
      hasImageOverlay: Boolean(parsed.watermark.hasImageOverlay && resolvedOverlayId),
      overlayAssetId: resolvedOverlayId,
    },
    exportSettings: parsed.exportSettings,
  };
}

export function clampEditorDimension(value: number): number {
  if (!Number.isFinite(value)) return EDITOR_MIN_DIM;
  return Math.max(EDITOR_MIN_DIM, Math.min(EDITOR_MAX_DIM, Math.round(value)));
}

export function createInitialEditorSnapshot(
  srcWidth: number,
  srcHeight: number,
  hasTransparency: boolean,
  preferredFormat?: EditorExportFormat
): EditorSnapshot {
  const safeW = Math.max(1, Math.round(srcWidth));
  const safeH = Math.max(1, Math.round(srcHeight));
  const format: EditorExportFormat =
    preferredFormat ?? (hasTransparency ? 'image/png' : 'image/webp');

  return {
    geometrySteps: [],
    customRotation: { ...DEFAULT_CUSTOM_ROTATION },
    resize: {
      enabled: false,
      width: safeW,
      height: safeH,
      lockAspect: true,
    },
    adjustments: { ...DEFAULT_EDITOR_ADJUSTMENTS },
    canvas: {
      ...DEFAULT_EDITOR_CANVAS,
      transparentBackground: hasTransparency,
    },
    watermark: {
      text: '',
      color: '#ffffff',
      opacity: 70,
      scale: 20,
      margin: 24,
      anchor: 'bottom-right',
      hasImageOverlay: false,
      overlayAssetId: null,
    },
    exportSettings: {
      format,
      quality: 86,
      backgroundColor: '#ffffff',
    },
  };
}

/**
 * Walks cumulative applied crop, 90-degree rotation, and flip steps in exact order
 * to compute the current post-geometry dimensions before custom rotation, resizing, and padding.
 */
export function computePostGeometryDimensions(
  srcWidth: number,
  srcHeight: number,
  geometrySteps: EditorGeometryStep[]
): { width: number; height: number } {
  let w = Math.max(1, Math.round(srcWidth));
  let h = Math.max(1, Math.round(srcHeight));

  for (const step of geometrySteps) {
    if (step.type === 'crop') {
      const clamped = clampCropRect(step.rect, w, h);
      w = clamped.width;
      h = clamped.height;
    } else if (step.type === 'rotate') {
      const prevW = w;
      w = h;
      h = prevW;
    }
    // flip preserves width & height
  }

  return { width: w, height: h };
}

/**
 * Computes the exact final output dimensions that export will produce,
 * accounting for geometry steps, custom rotation, resize, and canvas padding.
 */
export function computeFinalEditorDimensions(
  srcWidth: number,
  srcHeight: number,
  snapshot: EditorSnapshot
): { width: number; height: number; geoWidth: number; geoHeight: number } {
  const geo = computePostGeometryDimensions(srcWidth, srcHeight, snapshot.geometrySteps);

  let rotW = geo.width;
  let rotH = geo.height;
  if (snapshot.customRotation.angle !== 0) {
    const rotated = computeRotatedDimensions(
      geo.width,
      geo.height,
      snapshot.customRotation.angle,
      snapshot.customRotation.edgeBehavior
    );
    rotW = rotated.outWidth;
    rotH = rotated.outHeight;
  }

  const baseW = snapshot.resize.enabled ? clampEditorDimension(snapshot.resize.width) : rotW;
  const baseH = snapshot.resize.enabled ? clampEditorDimension(snapshot.resize.height) : rotH;

  const padH = Math.max(0, Math.round(snapshot.canvas.padLeft)) + Math.max(0, Math.round(snapshot.canvas.padRight));
  const padV = Math.max(0, Math.round(snapshot.canvas.padTop)) + Math.max(0, Math.round(snapshot.canvas.padBottom));

  return {
    width: baseW + padH,
    height: baseH + padV,
    geoWidth: geo.width,
    geoHeight: geo.height,
  };
}

export function applyCropStep(
  snapshot: EditorSnapshot,
  srcWidth: number,
  srcHeight: number,
  cropRect: Rect
): EditorSnapshot {
  const geo = computePostGeometryDimensions(srcWidth, srcHeight, snapshot.geometrySteps);
  const clamped = clampCropRect(cropRect, geo.width, geo.height);

  if (
    clamped.x === 0 &&
    clamped.y === 0 &&
    clamped.width === geo.width &&
    clamped.height === geo.height
  ) {
    return snapshot;
  }

  return {
    ...snapshot,
    geometrySteps: [...snapshot.geometrySteps, { type: 'crop', rect: clamped }],
    resize: {
      ...snapshot.resize,
      enabled: false,
      width: clamped.width,
      height: clamped.height,
    },
  };
}

export function applyRotateStep(
  snapshot: EditorSnapshot,
  srcWidth: number,
  srcHeight: number,
  delta: 90 | -90
): EditorSnapshot {
  const nextSteps: EditorGeometryStep[] = [...snapshot.geometrySteps, { type: 'rotate', delta }];
  const nextGeo = computePostGeometryDimensions(srcWidth, srcHeight, nextSteps);

  const nextResize = snapshot.resize.enabled
    ? {
        ...snapshot.resize,
        width: snapshot.resize.height,
        height: snapshot.resize.width,
      }
    : {
        ...snapshot.resize,
        width: nextGeo.width,
        height: nextGeo.height,
      };

  return {
    ...snapshot,
    geometrySteps: nextSteps,
    resize: nextResize,
  };
}

export function applyFlipStep(
  snapshot: EditorSnapshot,
  axis: 'h' | 'v'
): EditorSnapshot {
  return {
    ...snapshot,
    geometrySteps: [...snapshot.geometrySteps, { type: 'flip', axis }],
  };
}

export function updateResizeDimensions(
  snapshot: EditorSnapshot,
  srcWidth: number,
  srcHeight: number,
  changedAxis: 'width' | 'height',
  rawValue: number
): EditorSnapshot {
  const geo = computePostGeometryDimensions(srcWidth, srcHeight, snapshot.geometrySteps);
  const clampedVal = clampEditorDimension(rawValue);

  let nextW = snapshot.resize.width;
  let nextH = snapshot.resize.height;

  if (changedAxis === 'width') {
    nextW = clampedVal;
    if (snapshot.resize.lockAspect) {
      nextH = Math.max(1, Math.min(EDITOR_MAX_DIM, Math.round((nextW * geo.height) / geo.width)));
    }
  } else {
    nextH = clampedVal;
    if (snapshot.resize.lockAspect) {
      nextW = Math.max(1, Math.min(EDITOR_MAX_DIM, Math.round((nextH * geo.width) / geo.height)));
    }
  }

  return {
    ...snapshot,
    resize: {
      ...snapshot.resize,
      enabled: nextW !== geo.width || nextH !== geo.height,
      width: nextW,
      height: nextH,
    },
  };
}

export function buildEditedFilename(sourceFileName: string, format: EditorExportFormat): string {
  const base = sanitizeBaseName(sourceFileName);
  const ext = extensionForOutputFormat(format);
  const normalizedBase = base.endsWith('-edited') ? base : `${base}-edited`;
  return `${normalizedBase}.${ext}`;
}

export function createEditorHistory(initial: EditorSnapshot): EditorHistoryState {
  return {
    past: [],
    present: initial,
    future: [],
  };
}

export function snapshotsEqual(a: EditorSnapshot, b: EditorSnapshot): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Pure unsaved-changes detector: returns true ONLY when real user modifications exist
 * relative to the baseline (initial opened photo or last saved cloud snapshot).
 */
export function hasUnsavedEditorChanges(params: {
  hasSource: boolean;
  currentSnapshot: EditorSnapshot | null;
  baselineSnapshot: EditorSnapshot | null;
  currentTitle?: string;
  savedTitle?: string;
  isCloudProject?: boolean;
}): boolean {
  if (!params.hasSource || !params.currentSnapshot || !params.baselineSnapshot) {
    return false;
  }
  if (!snapshotsEqual(params.currentSnapshot, params.baselineSnapshot)) {
    return true;
  }
  if (
    params.isCloudProject &&
    typeof params.currentTitle === 'string' &&
    typeof params.savedTitle === 'string' &&
    params.currentTitle.trim() !== params.savedTitle.trim()
  ) {
    return true;
  }
  return false;
}

export function commitEditorHistory(
  history: EditorHistoryState,
  next: EditorSnapshot
): EditorHistoryState {
  if (snapshotsEqual(history.present, next)) {
    return history;
  }
  const past = [...history.past, history.present].slice(-MAX_HISTORY_ENTRIES);
  return {
    past,
    present: next,
    future: [],
  };
}

export function replacePresentWithoutHistory(
  history: EditorHistoryState,
  next: EditorSnapshot
): EditorHistoryState {
  return {
    ...history,
    present: next,
  };
}

/**
 * Commits a continuous drag/gesture (e.g., slider drag) as ONE single history entry
 * from the captured pre-drag origin snapshot to the final released snapshot.
 */
export function commitFromOriginSnapshot(
  history: EditorHistoryState,
  origin: EditorSnapshot,
  finalSnapshot: EditorSnapshot
): EditorHistoryState {
  if (snapshotsEqual(origin, finalSnapshot)) {
    return history;
  }
  const past = [...history.past, origin].slice(-MAX_HISTORY_ENTRIES);
  return {
    past,
    present: finalSnapshot,
    future: [],
  };
}

export function undoEditorHistory(history: EditorHistoryState): EditorHistoryState {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future].slice(0, MAX_HISTORY_ENTRIES),
  };
}

export function redoEditorHistory(history: EditorHistoryState): EditorHistoryState {
  if (history.future.length === 0) return history;
  const next = history.future[0];
  return {
    past: [...history.past, history.present].slice(-MAX_HISTORY_ENTRIES),
    present: next,
    future: history.future.slice(1),
  };
}

/**
 * Returns the set of all watermark overlay asset IDs still referenced anywhere
 * in `past`, `present`, or `future` history entries so Undo/Redo never loses a logo.
 */
export function collectReferencedOverlayIds(history: EditorHistoryState): Set<string> {
  const referenced = new Set<string>();
  const allSnapshots = [...history.past, history.present, ...history.future];
  for (const snap of allSnapshots) {
    if (snap.watermark.hasImageOverlay && snap.watermark.overlayAssetId) {
      referenced.add(snap.watermark.overlayAssetId);
    }
  }
  return referenced;
}

/**
 * Identifies overlay registry keys that are no longer referenced by any undo/redo
 * entry and can be safely released from memory.
 */
export function findUnreferencedOverlayIds(
  registeredIds: Iterable<string>,
  history: EditorHistoryState
): string[] {
  const referenced = collectReferencedOverlayIds(history);
  const unreferenced: string[] = [];
  for (const id of registeredIds) {
    if (!referenced.has(id)) {
      unreferenced.push(id);
    }
  }
  return unreferenced;
}

export interface GenerationGuard {
  /** Starts a new load generation, aborting any previous in-flight AbortController. */
  begin(): { generation: number; signal: AbortSignal };
  /** Returns true only if `generation` is still the active generation. */
  isCurrent(generation: number): boolean;
  /** Cancels any active generation (e.g., on unmount or clear). */
  invalidate(): void;
  /** Current monotonic generation counter. */
  current(): number;
}

/**
 * Monotonic generation + AbortController guard preventing rapid file replacement
 * or out-of-order async decode completions from overwriting newer workspace state.
 */
export function createGenerationGuard(): GenerationGuard {
  let gen = 0;
  let activeController: AbortController | null = null;

  return {
    begin() {
      activeController?.abort();
      activeController = new AbortController();
      gen += 1;
      return { generation: gen, signal: activeController.signal };
    },
    isCurrent(generation: number) {
      return generation === gen;
    },
    invalidate() {
      activeController?.abort();
      activeController = null;
      gen += 1;
    },
    current() {
      return gen;
    },
  };
}
