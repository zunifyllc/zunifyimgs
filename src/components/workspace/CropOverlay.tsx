'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { clampCropRect, mapPreviewCropToSource, type Rect } from '@/lib/image/geometry';

interface CropOverlayProps {
  imageSrc: string;
  sourceWidth: number;
  sourceHeight: number;
  cropRect: Rect;
  aspectRatio: number | null;
  onChange: (next: Rect) => void;
}

type DragMode = 'move' | 'nw' | 'ne' | 'sw' | 'se';

export function CropOverlay({
  imageSrc,
  sourceWidth,
  sourceHeight,
  cropRect,
  aspectRatio,
  onChange,
}: CropOverlayProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [displaySize, setDisplaySize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const dragRef = useRef<{
    mode: DragMode;
    startX: number;
    startY: number;
    startRect: Rect;
    dispW: number;
    dispH: number;
  } | null>(null);

  const measureImage = useCallback(() => {
    const el = imgRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setDisplaySize({ w: rect.width, h: rect.height });
    }
  }, []);

  useEffect(() => {
    measureImage();
    const el = imgRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measureImage());
    ro.observe(el);
    window.addEventListener('resize', measureImage);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measureImage);
    };
  }, [measureImage, imageSrc]);

  const scaleX = displaySize.w > 0 ? displaySize.w / sourceWidth : 1;
  const scaleY = displaySize.h > 0 ? displaySize.h / sourceHeight : 1;

  const boxLeft = cropRect.x * scaleX;
  const boxTop = cropRect.y * scaleY;
  const boxW = cropRect.width * scaleX;
  const boxH = cropRect.height * scaleY;

  const handlePointerDown = (e: React.PointerEvent, mode: DragMode) => {
    e.preventDefault();
    e.stopPropagation();
    const el = imgRef.current;
    if (!el) return;
    const bounds = el.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) return;

    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startRect: {
        x: cropRect.x * (bounds.width / sourceWidth),
        y: cropRect.y * (bounds.height / sourceHeight),
        width: cropRect.width * (bounds.width / sourceWidth),
        height: cropRect.height * (bounds.height / sourceHeight),
      },
      dispW: bounds.width,
      dispH: bounds.height,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    e.preventDefault();
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const { dispW, dispH, startRect, mode } = drag;

    let next: Rect = { ...startRect };
    const minDisp = 20;

    if (mode === 'move') {
      next.x = Math.max(0, Math.min(dispW - startRect.width, startRect.x + dx));
      next.y = Math.max(0, Math.min(dispH - startRect.height, startRect.y + dy));
    } else {
      let left = startRect.x;
      let top = startRect.y;
      let right = startRect.x + startRect.width;
      let bottom = startRect.y + startRect.height;

      if (mode === 'nw' || mode === 'sw') left = Math.max(0, Math.min(right - minDisp, left + dx));
      if (mode === 'ne' || mode === 'se') right = Math.min(dispW, Math.max(left + minDisp, right + dx));
      if (mode === 'nw' || mode === 'ne') top = Math.max(0, Math.min(bottom - minDisp, top + dy));
      if (mode === 'sw' || mode === 'se') bottom = Math.min(dispH, Math.max(top + minDisp, bottom + dy));

      let w = right - left;
      let h = bottom - top;

      if (aspectRatio && aspectRatio > 0) {
        // Adjust height to enforce aspect ratio in CSS display coordinates
        const srcDispRatio = (aspectRatio * (dispW / sourceWidth)) / (dispH / sourceHeight);
        h = w / srcDispRatio;
        if (top + h > dispH) {
          h = dispH - top;
          w = h * srcDispRatio;
        }
        if (left + w > dispW) {
          w = dispW - left;
          h = w / srcDispRatio;
        }
      }

      next = { x: left, y: top, width: Math.max(minDisp, w), height: Math.max(minDisp, h) };
    }

    const mapped = mapPreviewCropToSource({
      displayRect: next,
      displayedWidth: dispW,
      displayedHeight: dispH,
      sourceWidth,
      sourceHeight,
    });
    onChange(clampCropRect(mapped, sourceWidth, sourceHeight));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  return (
    <div
      className="relative inline-block max-w-full select-none touch-none"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <img
        ref={imgRef}
        src={imageSrc}
        alt="Crop preview"
        onLoad={measureImage}
        draggable={false}
        className="block max-h-[520px] max-w-full object-contain"
      />

      {displaySize.w > 0 && displaySize.h > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        >
          {/* Darkened outer mask regions */}
          <div
            className="absolute left-0 top-0 w-full bg-slate-950/55"
            style={{ height: `${Math.max(0, boxTop)}px` }}
          />
          <div
            className="absolute bottom-0 left-0 w-full bg-slate-950/55"
            style={{ top: `${Math.min(displaySize.h, boxTop + boxH)}px` }}
          />
          <div
            className="absolute left-0 bg-slate-950/55"
            style={{
              top: `${boxTop}px`,
              height: `${boxH}px`,
              width: `${Math.max(0, boxLeft)}px`,
            }}
          />
          <div
            className="absolute right-0 bg-slate-950/55"
            style={{
              top: `${boxTop}px`,
              height: `${boxH}px`,
              left: `${Math.min(displaySize.w, boxLeft + boxW)}px`,
            }}
          />
        </div>
      )}

      {displaySize.w > 0 && displaySize.h > 0 && (
        <div
          data-testid="crop-box"
          role="presentation"
          onPointerDown={(e) => handlePointerDown(e, 'move')}
          style={{
            left: `${boxLeft}px`,
            top: `${boxTop}px`,
            width: `${boxW}px`,
            height: `${boxH}px`,
          }}
          className="absolute cursor-move border-2 border-sky-400 shadow-[0_0_0_1px_rgba(15,23,42,0.6)]"
        >
          {/* Rule-of-thirds guides */}
          <div className="pointer-events-none absolute inset-y-0 left-1/3 w-px bg-white/40" />
          <div className="pointer-events-none absolute inset-y-0 left-2/3 w-px bg-white/40" />
          <div className="pointer-events-none absolute inset-x-0 top-1/3 h-px bg-white/40" />
          <div className="pointer-events-none absolute inset-x-0 top-2/3 h-px bg-white/40" />

          {/* Corner handles */}
          {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
            <button
              key={corner}
              type="button"
              aria-label={`Resize crop ${corner}`}
              onPointerDown={(e) => handlePointerDown(e, corner)}
              className={`absolute h-4 w-4 rounded-sm border-2 border-slate-950 bg-white shadow ${
                corner === 'nw'
                  ? '-left-2 -top-2 cursor-nwse-resize'
                  : corner === 'ne'
                    ? '-right-2 -top-2 cursor-nesw-resize'
                    : corner === 'sw'
                      ? '-bottom-2 -left-2 cursor-nesw-resize'
                      : '-bottom-2 -right-2 cursor-nwse-resize'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
