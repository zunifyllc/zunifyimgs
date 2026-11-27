import type { ResizeMode } from '@/lib/tools/types';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ResizePlan {
  canvasWidth: number;
  canvasHeight: number;
  srcRect: Rect;
  dstRect: Rect;
  wasSkippedDueToNoUpscale: boolean;
}

export type WatermarkAnchor =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'middle-left'
  | 'center'
  | 'middle-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export function computeResizePlan(params: {
  srcWidth: number;
  srcHeight: number;
  mode: ResizeMode;
  targetWidth: number;
  targetHeight: number;
  percentage: number;
  allowUpscale: boolean;
}): ResizePlan {
  const srcW = Math.max(1, Math.round(params.srcWidth));
  const srcH = Math.max(1, Math.round(params.srcHeight));
  const reqW = Math.max(1, Math.round(params.targetWidth));
  const reqH = Math.max(1, Math.round(params.targetHeight));

  if (params.mode === 'percentage') {
    const rawScale = Math.max(1, params.percentage) / 100;
    const scale = params.allowUpscale ? rawScale : Math.min(1, rawScale);
    const outW = Math.max(1, Math.round(srcW * scale));
    const outH = Math.max(1, Math.round(srcH * scale));
    return {
      canvasWidth: outW,
      canvasHeight: outH,
      srcRect: { x: 0, y: 0, width: srcW, height: srcH },
      dstRect: { x: 0, y: 0, width: outW, height: outH },
      wasSkippedDueToNoUpscale: !params.allowUpscale && rawScale > 1,
    };
  }

  if (params.mode === 'fit') {
    const scaleX = reqW / srcW;
    const scaleY = reqH / srcH;
    const rawScale = Math.min(scaleX, scaleY);
    const scale = params.allowUpscale ? rawScale : Math.min(1, rawScale);
    const outW = Math.max(1, Math.round(srcW * scale));
    const outH = Math.max(1, Math.round(srcH * scale));
    return {
      canvasWidth: outW,
      canvasHeight: outH,
      srcRect: { x: 0, y: 0, width: srcW, height: srcH },
      dstRect: { x: 0, y: 0, width: outW, height: outH },
      wasSkippedDueToNoUpscale: !params.allowUpscale && rawScale > 1,
    };
  }

  if (params.mode === 'fill') {
    const targetAspect = reqW / reqH;
    const srcAspect = srcW / srcH;
    let cropW = srcW;
    let cropH = srcH;
    let cropX = 0;
    let cropY = 0;

    if (srcAspect > targetAspect) {
      cropW = Math.max(1, Math.round(srcH * targetAspect));
      cropX = Math.round((srcW - cropW) / 2);
    } else if (srcAspect < targetAspect) {
      cropH = Math.max(1, Math.round(srcW / targetAspect));
      cropY = Math.round((srcH - cropH) / 2);
    }

    const outW = params.allowUpscale ? reqW : Math.min(reqW, cropW);
    const outH = params.allowUpscale ? reqH : Math.min(reqH, cropH);

    return {
      canvasWidth: Math.max(1, outW),
      canvasHeight: Math.max(1, outH),
      srcRect: { x: cropX, y: cropY, width: cropW, height: cropH },
      dstRect: { x: 0, y: 0, width: Math.max(1, outW), height: Math.max(1, outH) },
      wasSkippedDueToNoUpscale: !params.allowUpscale && (reqW > cropW || reqH > cropH),
    };
  }

  if (params.mode === 'pad') {
    const rawScale = Math.min(reqW / srcW, reqH / srcH);
    const scale = params.allowUpscale ? rawScale : Math.min(1, rawScale);
    const drawW = Math.max(1, Math.round(srcW * scale));
    const drawH = Math.max(1, Math.round(srcH * scale));
    const dx = Math.round((reqW - drawW) / 2);
    const dy = Math.round((reqH - drawH) / 2);
    return {
      canvasWidth: reqW,
      canvasHeight: reqH,
      srcRect: { x: 0, y: 0, width: srcW, height: srcH },
      dstRect: { x: dx, y: dy, width: drawW, height: drawH },
      wasSkippedDueToNoUpscale: !params.allowUpscale && rawScale > 1,
    };
  }

  // Exact mode
  const outW = params.allowUpscale ? reqW : Math.min(reqW, srcW);
  const outH = params.allowUpscale ? reqH : Math.min(reqH, srcH);
  return {
    canvasWidth: Math.max(1, outW),
    canvasHeight: Math.max(1, outH),
    srcRect: { x: 0, y: 0, width: srcW, height: srcH },
    dstRect: { x: 0, y: 0, width: Math.max(1, outW), height: Math.max(1, outH) },
    wasSkippedDueToNoUpscale: !params.allowUpscale && (reqW > srcW || reqH > srcH),
  };
}

/**
 * Maps a crop rectangle expressed in CSS display coordinates onto exact source pixels,
 * invariant to CSS preview dimensions, browser zoom, and device pixel ratio.
 */
export function mapPreviewCropToSource(params: {
  displayRect: Rect;
  displayedWidth: number;
  displayedHeight: number;
  sourceWidth: number;
  sourceHeight: number;
}): Rect {
  const safeDispW = Math.max(1, params.displayedWidth);
  const safeDispH = Math.max(1, params.displayedHeight);
  const scaleX = params.sourceWidth / safeDispW;
  const scaleY = params.sourceHeight / safeDispH;

  let x = Math.round(params.displayRect.x * scaleX);
  let y = Math.round(params.displayRect.y * scaleY);
  let width = Math.round(params.displayRect.width * scaleX);
  let height = Math.round(params.displayRect.height * scaleY);

  x = Math.max(0, Math.min(params.sourceWidth - 1, x));
  y = Math.max(0, Math.min(params.sourceHeight - 1, y));
  width = Math.max(8, Math.min(params.sourceWidth - x, width));
  height = Math.max(8, Math.min(params.sourceHeight - y, height));

  return { x, y, width, height };
}

export function clampCropRect(rect: Rect, sourceWidth: number, sourceHeight: number): Rect {
  const minSize = Math.min(8, sourceWidth, sourceHeight);
  const width = Math.max(minSize, Math.min(sourceWidth, Math.round(rect.width)));
  const height = Math.max(minSize, Math.min(sourceHeight, Math.round(rect.height)));
  const x = Math.max(0, Math.min(sourceWidth - width, Math.round(rect.x)));
  const y = Math.max(0, Math.min(sourceHeight - height, Math.round(rect.y)));
  return { x, y, width, height };
}

export function createCenteredAspectCrop(
  sourceWidth: number,
  sourceHeight: number,
  aspectRatio: number | null
): Rect {
  if (!aspectRatio || !Number.isFinite(aspectRatio) || aspectRatio <= 0) {
    return { x: 0, y: 0, width: sourceWidth, height: sourceHeight };
  }
  const srcRatio = sourceWidth / sourceHeight;
  let width = sourceWidth;
  let height = sourceHeight;
  if (srcRatio > aspectRatio) {
    width = Math.round(sourceHeight * aspectRatio);
  } else {
    height = Math.round(sourceWidth / aspectRatio);
  }
  width = Math.max(8, Math.min(sourceWidth, width));
  height = Math.max(8, Math.min(sourceHeight, height));
  return {
    x: Math.round((sourceWidth - width) / 2),
    y: Math.round((sourceHeight - height) / 2),
    width,
    height,
  };
}

export function computeRotatedDimensions(
  width: number,
  height: number,
  degrees: number,
  edgeBehavior: 'expand' | 'crop'
): { outWidth: number; outHeight: number } {
  const normalized = ((degrees % 360) + 360) % 360;
  if (normalized === 0 || normalized === 180) {
    return { outWidth: width, outHeight: height };
  }
  if (normalized === 90 || normalized === 270) {
    return { outWidth: height, outHeight: width };
  }
  if (edgeBehavior === 'crop') {
    return { outWidth: width, outHeight: height };
  }
  const rad = (normalized * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  return {
    outWidth: Math.max(1, Math.ceil(width * cos + height * sin)),
    outHeight: Math.max(1, Math.ceil(width * sin + height * cos)),
  };
}

/**
 * Computes exact watermark top-left pixel coordinates for any canvas dimension,
 * scaling margin proportionally to reference short edge so preview and full export match identically.
 */
export function computeWatermarkPlacement(params: {
  canvasWidth: number;
  canvasHeight: number;
  itemWidth: number;
  itemHeight: number;
  anchor: WatermarkAnchor;
  marginPx: number;
  referenceDimension?: number;
}): { x: number; y: number } {
  const { canvasWidth, canvasHeight, itemWidth, itemHeight, anchor } = params;
  // Margin scales linearly with canvas ratio if preview is downscaled
  const scaleFactor =
    params.referenceDimension && params.referenceDimension > 0
      ? Math.min(canvasWidth, canvasHeight) / params.referenceDimension
      : 1;
  const margin = Math.max(0, Math.round(params.marginPx * scaleFactor));

  let x = margin;
  if (anchor.endsWith('center') || anchor === 'center') {
    x = Math.round((canvasWidth - itemWidth) / 2);
  } else if (anchor.endsWith('right')) {
    x = Math.round(canvasWidth - itemWidth - margin);
  }

  let y = margin;
  if (anchor.startsWith('middle') || anchor === 'center') {
    y = Math.round((canvasHeight - itemHeight) / 2);
  } else if (anchor.startsWith('bottom')) {
    y = Math.round(canvasHeight - itemHeight - margin);
  }

  x = Math.max(0, Math.min(Math.max(0, canvasWidth - itemWidth), x));
  y = Math.max(0, Math.min(Math.max(0, canvasHeight - itemHeight), y));

  return { x, y };
}

/**
 * 3x3 unsharp sharpening convolution kernel applied directly to RGBA pixel data.
 */
export function applySharpenConvolution(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  strengthPercent: number
): Uint8ClampedArray {
  const amount = Math.max(0, Math.min(100, strengthPercent)) / 100;
  if (amount <= 0) return data;

  const out = new Uint8ClampedArray(data.length);
  const weight = amount * 1.4;
  const center = 1 + 4 * weight;
  const edge = -weight;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        out[idx] = data[idx];
        out[idx + 1] = data[idx + 1];
        out[idx + 2] = data[idx + 2];
        out[idx + 3] = data[idx + 3];
        continue;
      }

      const up = ((y - 1) * width + x) * 4;
      const down = ((y + 1) * width + x) * 4;
      const left = (y * width + (x - 1)) * 4;
      const right = (y * width + (x + 1)) * 4;

      for (let c = 0; c < 3; c++) {
        const val =
          data[idx + c] * center +
          (data[up + c] + data[down + c] + data[left + c] + data[right + c]) * edge;
        out[idx + c] = Math.max(0, Math.min(255, Math.round(val)));
      }
      out[idx + 3] = data[idx + 3];
    }
  }

  return out;
}

export interface PaletteSwatch {
  hex: string;
  rgb: string;
  r: number;
  g: number;
  b: number;
  percentage: number;
}

export function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

/**
 * Extracts dominant non-transparent colors via 5-bit per channel histogram clustering.
 */
export function extractDominantColors(
  rgba: Uint8ClampedArray,
  count = 6
): PaletteSwatch[] {
  const buckets = new Map<number, { count: number; rSum: number; gSum: number; bSum: number }>();
  let totalOpaque = 0;

  const pixelCount = rgba.length / 4;
  const step = Math.max(1, Math.floor(pixelCount / 30000));

  for (let p = 0; p < pixelCount; p += step) {
    const i = p * 4;
    if (rgba[i + 3] < 128) continue;
    totalOpaque += 1;
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const existing = buckets.get(key);
    if (existing) {
      existing.count += 1;
      existing.rSum += r;
      existing.gSum += g;
      existing.bSum += b;
    } else {
      buckets.set(key, { count: 1, rSum: r, gSum: g, bSum: b });
    }
  }

  if (totalOpaque === 0) return [];

  const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
  const selected: PaletteSwatch[] = [];

  for (const bucket of sorted) {
    const r = Math.round(bucket.rSum / bucket.count);
    const g = Math.round(bucket.gSum / bucket.count);
    const b = Math.round(bucket.bSum / bucket.count);

    // Avoid near-duplicate swatches unless we have very few distinct colors
    const tooClose = selected.some((s) => {
      const dr = s.r - r;
      const dg = s.g - g;
      const db = s.b - b;
      return Math.sqrt(dr * dr + dg * dg + db * db) < 34;
    });

    if (!tooClose || sorted.length <= count) {
      selected.push({
        hex: rgbToHex(r, g, b),
        rgb: `rgb(${r}, ${g}, ${b})`,
        r,
        g,
        b,
        percentage: Math.round((bucket.count / totalOpaque) * 1000) / 10,
      });
    }
    if (selected.length >= count) break;
  }

  return selected;
}
