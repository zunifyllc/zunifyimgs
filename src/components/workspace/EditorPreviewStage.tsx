'use client';

import { useEffect, useState } from 'react';
import {
  Grid,
  Maximize2,
  Minimize2,
  SplitSquareHorizontal,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { getPhase1Dictionary } from '@/lib/i18n/phase1Dictionary';
import type { Locale } from '@/lib/i18n/types';
import type { EditorTab } from '@/lib/image/editorState';
import type { Rect } from '@/lib/image/geometry';
import { CropOverlay } from './CropOverlay';

interface EditorPreviewStageProps {
  locale: Locale;
  activeTab: EditorTab;
  sourceFileName: string;
  originalPreviewUrl: string;
  previewUrl: string | null;
  cropBaseUrl: string | null;
  geoWidth: number;
  geoHeight: number;
  draftCropRect: Rect;
  cropAspect: number | null;
  appliedStepsCount: number;
  onChangeCropRect: (rect: Rect) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

const ZOOM_STEPS = [50, 75, 100, 125, 150, 200, 300] as const;

export function EditorPreviewStage({
  locale,
  activeTab,
  sourceFileName,
  originalPreviewUrl,
  previewUrl,
  cropBaseUrl,
  geoWidth,
  geoHeight,
  draftCropRect,
  cropAspect,
  appliedStepsCount,
  onChangeCropRect,
  isFullscreen,
  onToggleFullscreen,
}: EditorPreviewStageProps) {
  const w = getDictionary(locale).workspace;
  const ed = w.editor;
  const ed2 = getPhase1Dictionary(locale).editorV2;

  const [showCheckerboard, setShowCheckerboard] = useState(true);
  const [zoomMode, setZoomMode] = useState<'fit' | number>('fit');
  const [compareMode, setCompareMode] = useState(false);
  const [compareSplit, setCompareSplit] = useState(50);

  // Disable compare mode automatically when entering interactive crop mode
  const effectiveCompare = compareMode && activeTab !== 'crop';

  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onToggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen, onToggleFullscreen]);

  const handleZoomIn = () => {
    setZoomMode((prev) => {
      const current = prev === 'fit' ? 100 : prev;
      const next = ZOOM_STEPS.find((z) => z > current) ?? ZOOM_STEPS[ZOOM_STEPS.length - 1];
      return next;
    });
  };

  const handleZoomOut = () => {
    setZoomMode((prev) => {
      const current = prev === 'fit' ? 100 : prev;
      const reversed = [...ZOOM_STEPS].reverse();
      const next = reversed.find((z) => z < current) ?? ZOOM_STEPS[0];
      return next;
    });
  };

  const handleFit = () => setZoomMode('fit');

  const zoomScale = zoomMode === 'fit' ? 1 : zoomMode / 100;

  return (
    <div
      className={`min-w-0 rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-900 ${
        isFullscreen
          ? 'fixed inset-0 z-50 flex flex-col rounded-none border-0 p-4'
          : 'lg:col-span-7'
      }`}
    >
      {/* Preview Toolbar: Zoom In/Out/Fit, Compare Before/After, Checkerboard, Fullscreen */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-slate-700 dark:text-slate-300">
          {w.previewTab}
          {appliedStepsCount > 0 && (
            <span className="ml-2 font-mono text-[11px] font-normal text-slate-500 dark:text-slate-400">
              ({ed.appliedStepsLabel}: {appliedStepsCount})
            </span>
          )}
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Zoom Out / Fit / Zoom In */}
          <div className="inline-flex items-center overflow-hidden rounded-md border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoomMode === ZOOM_STEPS[0]}
              data-testid="editor-zoom-out"
              aria-label={ed2.zoomOut}
              title={ed2.zoomOut}
              className="inline-flex h-7 w-7 items-center justify-center bg-slate-50 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:bg-slate-800 dark:text-slate-200"
            >
              <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleFit}
              data-testid="editor-zoom-fit"
              className={`h-7 px-2 font-mono text-[11px] font-semibold transition-colors ${
                zoomMode === 'fit'
                  ? 'bg-sky-50 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300'
                  : 'bg-white text-slate-700 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {zoomMode === 'fit' ? ed2.fitToScreen : `${zoomMode}%`}
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoomMode === ZOOM_STEPS[ZOOM_STEPS.length - 1]}
              data-testid="editor-zoom-in"
              aria-label={ed2.zoomIn}
              title={ed2.zoomIn}
              className="inline-flex h-7 w-7 items-center justify-center bg-slate-50 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:bg-slate-800 dark:text-slate-200"
            >
              <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Before / After Compare Toggle */}
          {activeTab !== 'crop' && (
            <button
              type="button"
              onClick={() => setCompareMode((v) => !v)}
              aria-pressed={effectiveCompare}
              data-testid="editor-compare-toggle"
              className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs font-medium ${
                effectiveCompare
                  ? 'border-sky-600 bg-sky-50 text-sky-800 dark:border-sky-400 dark:bg-sky-950/40 dark:text-sky-300'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <SplitSquareHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{ed2.compareBeforeAfter}</span>
            </button>
          )}

          {/* Checkerboard */}
          <button
            type="button"
            onClick={() => setShowCheckerboard((v) => !v)}
            aria-pressed={showCheckerboard}
            title={w.checkerboard}
            className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs font-medium ${
              showCheckerboard
                ? 'border-sky-600 bg-sky-50 text-sky-800 dark:border-sky-400 dark:bg-sky-950/40 dark:text-sky-300'
                : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-400'
            }`}
          >
            <Grid className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{w.checkerboard}</span>
          </button>

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={onToggleFullscreen}
            data-testid="editor-fullscreen-toggle"
            aria-label={isFullscreen ? ed2.exitFullscreen : ed2.enterFullscreen}
            title={isFullscreen ? ed2.exitFullscreen : ed2.enterFullscreen}
            className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs font-medium ${
              isFullscreen
                ? 'border-sky-600 bg-sky-700 text-white dark:border-sky-400 dark:bg-sky-500 dark:text-slate-950'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {isFullscreen ? ed2.exitFullscreen : ed2.enterFullscreen}
            </span>
          </button>
        </div>
      </div>

      {/* Preview Canvas Frame */}
      <div
        className={`relative flex items-center justify-center overflow-auto rounded-lg border border-slate-200 p-3 dark:border-slate-800 ${
          isFullscreen ? 'min-h-0 flex-1' : 'min-h-[280px] sm:min-h-[420px]'
        } ${
          showCheckerboard
            ? 'bg-[repeating-conic-gradient(#e2e8f0_0%_25%,#f8fafc_0%_50%)] bg-[length:16px_16px] dark:bg-[repeating-conic-gradient(#1e293b_0%_25%,#0f172a_0%_50%)]'
            : 'bg-slate-100 dark:bg-slate-950'
        }`}
      >
        {activeTab === 'crop' && cropBaseUrl ? (
          <CropOverlay
            imageSrc={cropBaseUrl}
            sourceWidth={geoWidth}
            sourceHeight={geoHeight}
            cropRect={draftCropRect}
            aspectRatio={cropAspect}
            onChange={onChangeCropRect}
          />
        ) : effectiveCompare && previewUrl ? (
          <div
            data-testid="editor-compare-stage"
            className="relative inline-block max-w-full overflow-hidden rounded"
          >
            {/* Edited (After) base image */}
            <img
              src={previewUrl}
              alt={`${sourceFileName} (${ed2.afterLabel})`}
              className="block max-h-[520px] max-w-full object-contain select-none"
            />
            {/* Original (Before) clipped overlay */}
            <div
              className="pointer-events-none absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - compareSplit}% 0 0)` }}
            >
              <img
                src={originalPreviewUrl}
                alt={`${sourceFileName} (${ed2.beforeLabel})`}
                className="h-full w-full object-contain select-none"
              />
            </div>
            {/* Split Divider Line */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-0.5 bg-sky-500 shadow"
              style={{ left: `${compareSplit}%` }}
            />
            <span className="pointer-events-none absolute left-2 top-2 rounded bg-slate-950/75 px-2 py-0.5 text-[11px] font-semibold text-white">
              {ed2.beforeLabel}
            </span>
            <span className="pointer-events-none absolute right-2 top-2 rounded bg-sky-700/90 px-2 py-0.5 text-[11px] font-semibold text-white">
              {ed2.afterLabel}
            </span>
          </div>
        ) : previewUrl ? (
          <div
            className="inline-flex items-center justify-center transition-transform duration-150"
            style={
              zoomMode === 'fit'
                ? undefined
                : { transform: `scale(${zoomScale})`, transformOrigin: 'center center' }
            }
          >
            <img
              src={previewUrl}
              alt={sourceFileName}
              data-testid="editor-preview-image"
              className={`block object-contain ${
                isFullscreen ? 'max-h-[82vh] max-w-full' : 'max-h-[520px] max-w-full'
              }`}
            />
          </div>
        ) : (
          <span className="text-xs text-slate-500">{w.processing}</span>
        )}
      </div>

      {/* Before / After Slider Control */}
      {effectiveCompare && previewUrl && (
        <div className="mt-3 flex items-center gap-3">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
            {ed2.beforeLabel}
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={compareSplit}
            aria-label={ed2.compareBeforeAfter}
            data-testid="editor-compare-slider"
            onChange={(e) => setCompareSplit(Number(e.target.value))}
            className="flex-1 accent-sky-700 dark:accent-sky-400"
          />
          <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-400">
            {ed2.afterLabel}
          </span>
        </div>
      )}
    </div>
  );
}
