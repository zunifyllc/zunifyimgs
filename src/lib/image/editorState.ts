import { clampCropRect, type Rect, type WatermarkAnchor } from './geometry';
import { extensionForOutputFormat, sanitizeBaseName } from './signatures';

export type EditorTab = 'crop' | 'rotate' | 'resize' | 'watermark' | 'export';

export type EditorExportFormat = 'image/jpeg' | 'image/png' | 'image/webp';

export type EditorGeometryStep =
  | { type: 'crop'; rect: Rect }
  | { type: 'rotate'; delta: 90 | -90 };

export interface EditorSnapshot {
  geometrySteps: EditorGeometryStep[];
  resize: {
    enabled: boolean;
    width: number;
    height: number;
    lockAspect: boolean;
  };
  watermark: {
    text: string;
    color: string;
    opacity: number; // 5..100
    scale: number; // 5..60 (% of short edge)
    margin: number; // px relative to output short edge
    anchor: WatermarkAnchor;
    hasImageOverlay: boolean;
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
    resize: {
      enabled: false,
      width: safeW,
      height: safeH,
      lockAspect: true,
    },
    watermark: {
      text: '',
      color: '#ffffff',
      opacity: 70,
      scale: 20,
      margin: 24,
      anchor: 'bottom-right',
      hasImageOverlay: false,
    },
    exportSettings: {
      format,
      quality: 86,
      backgroundColor: '#ffffff',
    },
  };
}

/**
 * Walks cumulative applied crop and 90-degree rotation steps in exact order
 * to compute the current post-geometry dimensions before resizing.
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
  }

  return { width: w, height: h };
}

/**
 * Computes the exact final output dimensions that export will produce.
 */
export function computeFinalEditorDimensions(
  srcWidth: number,
  srcHeight: number,
  snapshot: EditorSnapshot
): { width: number; height: number; geoWidth: number; geoHeight: number } {
  const geo = computePostGeometryDimensions(srcWidth, srcHeight, snapshot.geometrySteps);
  if (!snapshot.resize.enabled) {
    return {
      width: geo.width,
      height: geo.height,
      geoWidth: geo.width,
      geoHeight: geo.height,
    };
  }
  return {
    width: clampEditorDimension(snapshot.resize.width),
    height: clampEditorDimension(snapshot.resize.height),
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

  // Skip no-op full-frame crop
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

function snapshotsEqual(a: EditorSnapshot, b: EditorSnapshot): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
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
