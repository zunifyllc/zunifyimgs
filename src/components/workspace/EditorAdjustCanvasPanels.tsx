'use client';

import { RotateCcw } from 'lucide-react';
import {
  DEFAULT_EDITOR_ADJUSTMENTS,
  DEFAULT_EDITOR_CANVAS,
  type EditorAdjustments,
  type EditorCanvasSettings,
  type EditorSnapshot,
} from '@/lib/image/editorState';
import { getPhase1Dictionary } from '@/lib/i18n/phase1Dictionary';
import type { Locale } from '@/lib/i18n/types';

interface EditorAdjustPanelProps {
  locale: Locale;
  adjustments: EditorAdjustments;
  beginGesture: () => void;
  updateDuringGesture: (updater: (prev: EditorSnapshot) => EditorSnapshot) => void;
  endGesture: () => void;
  commitSnapshot: (updater: (prev: EditorSnapshot) => EditorSnapshot) => void;
}

export function EditorAdjustPanel({
  locale,
  adjustments,
  beginGesture,
  updateDuringGesture,
  endGesture,
  commitSnapshot,
}: EditorAdjustPanelProps) {
  const ed2 = getPhase1Dictionary(locale).editorV2;

  const sliders: Array<{
    key: keyof EditorAdjustments;
    label: string;
    min: number;
    max: number;
    step?: number;
    unit: string;
    defaultValue: number;
  }> = [
    { key: 'brightness', label: ed2.brightness, min: 20, max: 200, unit: '%', defaultValue: 100 },
    { key: 'contrast', label: ed2.contrast, min: 20, max: 200, unit: '%', defaultValue: 100 },
    { key: 'saturation', label: ed2.saturation, min: 0, max: 200, unit: '%', defaultValue: 100 },
    { key: 'grayscale', label: ed2.grayscale, min: 0, max: 100, unit: '%', defaultValue: 0 },
    { key: 'sepia', label: ed2.sepia, min: 0, max: 100, unit: '%', defaultValue: 0 },
    { key: 'blur', label: ed2.blur, min: 0, max: 20, step: 0.5, unit: ' px', defaultValue: 0 },
    { key: 'sharpen', label: ed2.sharpen, min: 0, max: 100, unit: '%', defaultValue: 0 },
  ];

  const hasAnyAdjustment = sliders.some((s) => adjustments[s.key] !== s.defaultValue);

  return (
    <div className="space-y-4">
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
        {ed2.adjustHint}
      </p>

      <div className="space-y-3.5">
        {sliders.map((slider) => {
          const val = adjustments[slider.key];
          const isModified = val !== slider.defaultValue;
          return (
            <div key={slider.key} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <label
                  htmlFor={`editor-adj-${slider.key}`}
                  className="font-semibold text-slate-700 dark:text-slate-300"
                >
                  {slider.label}
                </label>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-slate-600 tabular-nums dark:text-slate-400">
                    {val}
                    {slider.unit}
                  </span>
                  {isModified && (
                    <button
                      type="button"
                      data-testid={`editor-reset-${slider.key}`}
                      aria-label={`${ed2.resetControl} ${slider.label}`}
                      onClick={() =>
                        commitSnapshot((prev) => ({
                          ...prev,
                          adjustments: {
                            ...prev.adjustments,
                            [slider.key]: slider.defaultValue,
                          },
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>{ed2.resetControl}</span>
                    </button>
                  )}
                </div>
              </div>
              <input
                id={`editor-adj-${slider.key}`}
                data-testid={`editor-adj-${slider.key}`}
                type="range"
                min={slider.min}
                max={slider.max}
                step={slider.step ?? 1}
                value={val}
                onPointerDown={beginGesture}
                onPointerUp={endGesture}
                onBlur={endGesture}
                onChange={(e) => {
                  const num = Number(e.target.value);
                  updateDuringGesture((prev) => ({
                    ...prev,
                    adjustments: {
                      ...prev.adjustments,
                      [slider.key]: num,
                    },
                  }));
                }}
                className="w-full accent-sky-700 dark:accent-sky-400"
              />
            </div>
          );
        })}
      </div>

      {hasAnyAdjustment && (
        <button
          type="button"
          data-testid="editor-reset-all-adjustments"
          onClick={() =>
            commitSnapshot((prev) => ({
              ...prev,
              adjustments: { ...DEFAULT_EDITOR_ADJUSTMENTS },
            }))
          }
          className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{ed2.resetAllAdjustments}</span>
        </button>
      )}
    </div>
  );
}

interface EditorCanvasPanelProps {
  locale: Locale;
  canvas: EditorCanvasSettings;
  exportFormat: EditorSnapshot['exportSettings']['format'];
  beginGesture: () => void;
  updateDuringGesture: (updater: (prev: EditorSnapshot) => EditorSnapshot) => void;
  endGesture: () => void;
  commitSnapshot: (updater: (prev: EditorSnapshot) => EditorSnapshot) => void;
}

export function EditorCanvasPanel({
  locale,
  canvas,
  exportFormat,
  beginGesture,
  updateDuringGesture,
  endGesture,
  commitSnapshot,
}: EditorCanvasPanelProps) {
  const ed2 = getPhase1Dictionary(locale).editorV2;
  const hasAnyCanvasChange =
    canvas.cornerRadius > 0 ||
    canvas.padTop > 0 ||
    canvas.padRight > 0 ||
    canvas.padBottom > 0 ||
    canvas.padLeft > 0 ||
    canvas.backgroundColor !== '#ffffff';

  const padFields: Array<{ key: 'padTop' | 'padRight' | 'padBottom' | 'padLeft'; label: string }> = [
    { key: 'padTop', label: ed2.padTop },
    { key: 'padRight', label: ed2.padRight },
    { key: 'padBottom', label: ed2.padBottom },
    { key: 'padLeft', label: ed2.padLeft },
  ];

  return (
    <div className="space-y-4">
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
        {ed2.canvasHint}
      </p>

      {/* Rounded Corners */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2 text-xs">
          <label
            htmlFor="editor-corner-radius"
            className="font-semibold text-slate-700 dark:text-slate-300"
          >
            {ed2.cornerRadius}
          </label>
          <div className="flex items-center gap-2">
            <span className="font-mono text-slate-600 tabular-nums dark:text-slate-400">
              {canvas.cornerRadius} px
            </span>
            {canvas.cornerRadius > 0 && (
              <button
                type="button"
                data-testid="editor-reset-corner-radius"
                onClick={() =>
                  commitSnapshot((prev) => ({
                    ...prev,
                    canvas: { ...prev.canvas, cornerRadius: 0 },
                  }))
                }
                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>{ed2.resetControl}</span>
              </button>
            )}
          </div>
        </div>
        <input
          id="editor-corner-radius"
          data-testid="editor-corner-radius"
          type="range"
          min={0}
          max={250}
          value={canvas.cornerRadius}
          onPointerDown={beginGesture}
          onPointerUp={endGesture}
          onBlur={endGesture}
          onChange={(e) => {
            const cornerRadius = Number(e.target.value);
            updateDuringGesture((prev) => ({
              ...prev,
              canvas: {
                ...prev.canvas,
                cornerRadius,
                transparentBackground:
                  prev.canvas.cornerRadius === 0 &&
                  cornerRadius > 0 &&
                  exportFormat !== 'image/jpeg' &&
                  prev.canvas.backgroundColor === '#ffffff'
                    ? true
                    : prev.canvas.transparentBackground,
              },
            }));
          }}
          className="w-full accent-sky-700 dark:accent-sky-400"
        />
      </div>

      {/* Transparent Background Toggle */}
      <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
        <label className="flex cursor-pointer items-center justify-between gap-3 text-xs font-semibold text-slate-800 dark:text-slate-200">
          <span>{ed2.transparentBackground}</span>
          <input
            type="checkbox"
            data-testid="editor-transparent-bg"
            checked={canvas.transparentBackground}
            onChange={(e) => {
              const checked = e.target.checked;
              commitSnapshot((prev) => ({
                ...prev,
                canvas: { ...prev.canvas, transparentBackground: checked },
              }));
            }}
            className="h-4 w-4 rounded border-slate-300 text-sky-700"
          />
        </label>
        {canvas.transparentBackground && exportFormat === 'image/jpeg' && (
          <p className="text-[11px] text-amber-800 dark:text-amber-300">
            {ed2.transparentJpegHint}
          </p>
        )}
      </div>

      {/* Background Color Picker */}
      <div className="flex items-center justify-between gap-3">
        <label
          htmlFor="editor-canvas-bg-color"
          className="text-xs font-semibold text-slate-700 dark:text-slate-300"
        >
          {ed2.backgroundColor}
        </label>
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
            {canvas.backgroundColor}
          </span>
          <input
            id="editor-canvas-bg-color"
            data-testid="editor-canvas-bg-color"
            type="color"
            value={canvas.backgroundColor}
            onChange={(e) => {
              const backgroundColor = e.target.value;
              commitSnapshot((prev) => ({
                ...prev,
                canvas: { ...prev.canvas, backgroundColor },
                exportSettings: { ...prev.exportSettings, backgroundColor },
              }));
            }}
            className="h-9 w-12 cursor-pointer rounded border border-slate-300 dark:border-slate-700"
          />
        </div>
      </div>

      {/* Canvas Expansion (Padding T/R/B/L) */}
      <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
        <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          {ed2.canvasExpansionLabel}
        </span>

        <div className="grid grid-cols-2 gap-2.5">
          {padFields.map((field) => (
            <div key={field.key} className="space-y-1">
              <label
                htmlFor={`editor-${field.key}`}
                className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
              >
                {field.label}
              </label>
              <input
                id={`editor-${field.key}`}
                data-testid={`editor-${field.key}`}
                type="number"
                min={0}
                max={500}
                value={canvas[field.key]}
                onFocus={beginGesture}
                onBlur={endGesture}
                onChange={(e) => {
                  const parsed = Math.max(0, Math.min(500, Number.parseInt(e.target.value || '0', 10) || 0));
                  updateDuringGesture((prev) => ({
                    ...prev,
                    canvas: { ...prev.canvas, [field.key]: parsed },
                  }));
                }}
                className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs tabular-nums text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          ))}
        </div>

        {/* Quick Uniform Padding Presets */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {ed2.uniformPadPreset}:
          </span>
          {[0, 24, 48, 96].map((px) => (
            <button
              key={px}
              type="button"
              data-testid={`editor-pad-preset-${px}`}
              onClick={() =>
                commitSnapshot((prev) => ({
                  ...prev,
                  canvas: {
                    ...prev.canvas,
                    padTop: px,
                    padRight: px,
                    padBottom: px,
                    padLeft: px,
                  },
                }))
              }
              className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {px === 0 ? '0' : `+${px}px`}
            </button>
          ))}
        </div>
      </div>

      {hasAnyCanvasChange && (
        <button
          type="button"
          data-testid="editor-reset-canvas"
          onClick={() =>
            commitSnapshot((prev) => ({
              ...prev,
              canvas: {
                ...DEFAULT_EDITOR_CANVAS,
                transparentBackground: prev.canvas.transparentBackground,
              },
            }))
          }
          className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{ed2.resetCanvas}</span>
        </button>
      )}
    </div>
  );
}
