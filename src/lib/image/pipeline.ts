'use client';

import type { OutputFormat, ResizeMode } from '@/lib/tools/types';
import {
  MAX_FILE_BYTES,
  MAX_PIXELS,
  detectSignature,
  encodeBmpFromRgba,
  expectedInputFormatForOutput,
  extensionForOutputFormat,
  hexToRgb,
  sanitizeBaseName,
  sanitizeSvg,
  type SignatureInspection,
} from './signatures';
import {
  applySharpenConvolution,
  clampCropRect,
  computeResizePlan,
  computeRotatedDimensions,
  computeWatermarkPlacement,
  type Rect,
  type WatermarkAnchor,
} from './geometry';
import {
  buildEditedFilename,
  clampEditorDimension,
  type EditorSnapshot,
} from './editorState';
import {
  decodeAvifLocally,
  decodeHeicLocally,
  encodeAvifLocally,
  encodePngLocally,
} from './codecs';
import { HeicGuardError } from './heicGuard';
import {
  compareMetadataRemoval,
  inspectMetadataFromBytes,
  readExifOrientation,
  type MetadataRemovalVerification,
  type MetadataReport,
} from './metadata';

export interface DecodedSourceImage {
  file: File;
  bytes: Uint8Array;
  signature: SignatureInspection;
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  hasTransparency: boolean;
  exifOrientation: number;
  frameCount: number;
  selectedFrameIndex: number;
  metadata: MetadataReport;
  previewUrl: string;
}

export interface TransformSettings {
  outputFormat: OutputFormat;
  quality: number; // 10..100
  pngColors: number; // 0 = lossless, 16..256 = quantized
  backgroundColor: string;
  transparentBackground: boolean;
  // Target size mode
  targetSizeKB?: number;
  allowResizeForTarget?: boolean;
  forceReencodeWhenUnderTarget?: boolean;
  // Resize
  enableResize?: boolean;
  resizeMode: ResizeMode;
  width: number;
  height: number;
  percentage: number;
  allowUpscale: boolean;
  // Crop
  cropRect?: Rect | null;
  // Rotate / flip
  rotateDegrees: number;
  rotateEdgeBehavior: 'expand' | 'crop';
  flipH: boolean;
  flipV: boolean;
  // Canvas padding
  padTop: number;
  padRight: number;
  padBottom: number;
  padLeft: number;
  // Adjustments
  brightness: number;
  contrast: number;
  saturation: number;
  grayscale: number;
  sepia: number;
  blur: number;
  sharpen: number;
  // Rounded corners
  cornerRadius: number;
  // Text watermark
  watermarkText: string;
  watermarkColor: string;
  watermarkAnchor: WatermarkAnchor;
  watermarkOpacity: number; // 5..100
  watermarkScale: number; // 5..60 (% of short edge)
  watermarkMargin: number; // px
  // Image watermark
  watermarkOverlayCanvas?: HTMLCanvasElement | null;
  // Metadata strip verification
  verifyMetadataRemoval?: boolean;
}

export interface ProcessResult {
  blob: Blob;
  url: string;
  fileName: string;
  outputFormat: OutputFormat;
  detectedOutputSignature: SignatureInspection;
  inputBytes: number;
  outputBytes: number;
  width: number;
  height: number;
  elapsedMs: number;
  alreadyUnderTarget?: boolean;
  targetNotMet?: boolean;
  achievedQuality?: number;
  wasUpscaleBlocked?: boolean;
  metadataVerification?: MetadataRemovalVerification;
}

export class PipelineError extends Error {
  code:
    | 'ZERO_BYTE'
    | 'FILE_TOO_LARGE'
    | 'PIXEL_LIMIT'
    | 'UNSUPPORTED'
    | 'CORRUPT'
    | 'SVG_BLOCKED'
    | 'ENCODER_UNAVAILABLE'
    | 'CANCELLED';
  details?: Record<string, string | number>;

  constructor(
    code: PipelineError['code'],
    message: string,
    details?: Record<string, string | number>
  ) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

export function createDefaultTransformSettings(
  srcWidth: number,
  srcHeight: number,
  outputFormat: OutputFormat = 'image/jpeg'
): TransformSettings {
  return {
    outputFormat,
    quality: 82,
    pngColors: 0,
    backgroundColor: '#ffffff',
    transparentBackground: false,
    allowResizeForTarget: false,
    forceReencodeWhenUnderTarget: false,
    enableResize: false,
    resizeMode: 'exact',
    width: srcWidth,
    height: srcHeight,
    percentage: 100,
    allowUpscale: false,
    cropRect: null,
    rotateDegrees: 0,
    rotateEdgeBehavior: 'expand',
    flipH: false,
    flipV: false,
    padTop: 0,
    padRight: 0,
    padBottom: 0,
    padLeft: 0,
    brightness: 100,
    contrast: 100,
    saturation: 100,
    grayscale: 0,
    sepia: 0,
    blur: 0,
    sharpen: 0,
    cornerRadius: 0,
    watermarkText: '',
    watermarkColor: '#ffffff',
    watermarkAnchor: 'bottom-right',
    watermarkOpacity: 65,
    watermarkScale: 20,
    watermarkMargin: 24,
    watermarkOverlayCanvas: null,
    verifyMetadataRemoval: false,
  };
}

function checkAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new PipelineError('CANCELLED', 'Processing was cancelled.');
  }
}

function detectCanvasTransparency(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  const sampleW = Math.min(width, 256);
  const sampleH = Math.min(height, 256);
  const probe = document.createElement('canvas');
  probe.width = sampleW;
  probe.height = sampleH;
  const pCtx = probe.getContext('2d', { willReadFrequently: true });
  if (!pCtx) return false;
  pCtx.drawImage(ctx.canvas, 0, 0, sampleW, sampleH);
  const data = pCtx.getImageData(0, 0, sampleW, sampleH).data;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 252) {
      probe.width = 0;
      probe.height = 0;
      return true;
    }
  }
  probe.width = 0;
  probe.height = 0;
  return false;
}

function loadHtmlImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new PipelineError('CORRUPT', 'Browser could not decode this image file.'));
    };
    img.src = url;
  });
}

function drawExifOriented(
  source: CanvasImageSource,
  rawW: number,
  rawH: number,
  orientation: number
): HTMLCanvasElement {
  const swap = orientation >= 5 && orientation <= 8;
  const canvas = document.createElement('canvas');
  canvas.width = swap ? rawH : rawW;
  canvas.height = swap ? rawW : rawH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new PipelineError('CORRUPT', 'Canvas 2D context unavailable.');

  ctx.save();
  switch (orientation) {
    case 2:
      ctx.transform(-1, 0, 0, 1, rawW, 0);
      break;
    case 3:
      ctx.transform(-1, 0, 0, -1, rawW, rawH);
      break;
    case 4:
      ctx.transform(1, 0, 0, -1, 0, rawH);
      break;
    case 5:
      ctx.transform(0, 1, 1, 0, 0, 0);
      break;
    case 6:
      ctx.transform(0, 1, -1, 0, rawH, 0);
      break;
    case 7:
      ctx.transform(0, -1, -1, 0, rawH, rawW);
      break;
    case 8:
      ctx.transform(0, -1, 1, 0, 0, rawW);
      break;
    default:
      break;
  }
  ctx.drawImage(source, 0, 0, rawW, rawH);
  ctx.restore();
  return canvas;
}

/**
 * Decodes a File locally, verifies its binary signature and limits,
 * and normalizes EXIF orientation upright WITHOUT double-rotating.
 */
export async function inspectAndDecodeFile(
  file: File,
  options?: {
    frameIndex?: number;
    signal?: AbortSignal;
  }
): Promise<DecodedSourceImage> {
  checkAborted(options?.signal);

  if (file.size === 0) {
    throw new PipelineError('ZERO_BYTE', 'File is empty (0 bytes).');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new PipelineError('FILE_TOO_LARGE', 'File exceeds the 50 MB local limit.');
  }

  const buffer = await file.arrayBuffer();
  checkAborted(options?.signal);
  const bytes = new Uint8Array(buffer);
  const signature = detectSignature(bytes);

  if (!signature.valid || signature.format === 'unknown') {
    throw new PipelineError('UNSUPPORTED', 'Unsupported or unrecognized file format.', {
      sig: signature.notes[0] || 'unknown',
    });
  }

  // Pre-decode pixel limit check when header provides dimensions
  if (
    signature.headerWidth &&
    signature.headerHeight &&
    signature.headerWidth * signature.headerHeight > MAX_PIXELS
  ) {
    throw new PipelineError('PIXEL_LIMIT', 'Image exceeds 48 megapixel local limit.', {
      w: signature.headerWidth,
      h: signature.headerHeight,
    });
  }

  const [metadata, exifOrientation] = await Promise.all([
    inspectMetadataFromBytes(bytes),
    readExifOrientation(bytes),
  ]);
  checkAborted(options?.signal);

  let canvas: HTMLCanvasElement;
  let frameCount = signature.frameCount;
  let selectedFrameIndex = 0;

  if (signature.format === 'svg') {
    const rawSvg = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    const sanitized = sanitizeSvg(rawSvg);
    if (!sanitized.safe || !sanitized.sanitizedSvg) {
      throw new PipelineError(
        'SVG_BLOCKED',
        sanitized.blockedReason || 'Unsafe SVG content blocked.',
        { reason: sanitized.blockedReason || 'forbidden content' }
      );
    }
    const svgBlob = new Blob([sanitized.sanitizedSvg], { type: 'image/svg+xml;charset=utf-8' });
    const img = await loadHtmlImageFromBlob(svgBlob);
    const targetW = sanitized.width || img.naturalWidth || 800;
    const targetH = sanitized.height || img.naturalHeight || 600;
    if (targetW * targetH > MAX_PIXELS) {
      throw new PipelineError('PIXEL_LIMIT', 'SVG dimensions exceed 48 MP limit.', {
        w: targetW,
        h: targetH,
      });
    }
    canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new PipelineError('CORRUPT', 'Canvas context unavailable.');
    ctx.drawImage(img, 0, 0, targetW, targetH);
  } else if (signature.format === 'heic') {
    let decoded;
    try {
      decoded = await decodeHeicLocally(bytes, options?.frameIndex ?? 0, options?.signal);
    } catch (err) {
      if (err instanceof HeicGuardError) {
        throw new PipelineError(err.code, err.message, err.details);
      }
      throw err;
    }
    checkAborted(options?.signal);
    frameCount = decoded.frameCount;
    selectedFrameIndex = decoded.frameIndex;
    // libheif already applies irot/imir transformations to decoded pixels!
    canvas = document.createElement('canvas');
    canvas.width = decoded.width;
    canvas.height = decoded.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new PipelineError('CORRUPT', 'Canvas context unavailable.');
    ctx.putImageData(decoded.imageData, 0, 0);
  } else if (signature.format === 'avif') {
    // Try native browser AVIF decode first; fall back to bundled @jsquash/avif WASM
    const blob = new Blob([bytes], { type: 'image/avif' });
    try {
      const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
      if (bitmap.width * bitmap.height > MAX_PIXELS) {
        bitmap.close();
        throw new PipelineError('PIXEL_LIMIT', 'AVIF exceeds 48 MP limit.', {
          w: bitmap.width,
          h: bitmap.height,
        });
      }
      canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        bitmap.close();
        throw new PipelineError('CORRUPT', 'Canvas context unavailable.');
      }
      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();
    } catch (err) {
      if (err instanceof PipelineError) throw err;
      const imageData = await decodeAvifLocally(bytes);
      canvas = document.createElement('canvas');
      canvas.width = imageData.width;
      canvas.height = imageData.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new PipelineError('CORRUPT', 'Canvas context unavailable.');
      ctx.putImageData(imageData, 0, 0);
    }
  } else {
    // JPEG, PNG, WebP, GIF, BMP
    // Explicitly decode with imageOrientation: 'from-image' via createImageBitmap when supported
    // so EXIF orientation is applied ONCE (upright) without double-rotating!
    const blob = new Blob([bytes], { type: signature.mime });
    let bitmap: ImageBitmap | null = null;
    try {
      if (typeof createImageBitmap === 'function') {
        bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
      }
    } catch {
      bitmap = null;
    }

    if (bitmap) {
      if (bitmap.width * bitmap.height > MAX_PIXELS) {
        bitmap.close();
        throw new PipelineError('PIXEL_LIMIT', 'Image exceeds 48 MP limit.', {
          w: bitmap.width,
          h: bitmap.height,
        });
      }
      // Verify whether createImageBitmap actually honored EXIF rotation on 90/270 JPEGs:
      // If headerWidth/headerHeight are known and orientation swaps axes (5..8),
      // an auto-oriented bitmap already has width === headerHeight & height === headerWidth.
      const expectsSwap = exifOrientation >= 5 && exifOrientation <= 8;
      const headerW = signature.headerWidth;
      const headerH = signature.headerHeight;
      const browserDidNotRotate =
        exifOrientation > 1 &&
        expectsSwap &&
        headerW &&
        headerH &&
        headerW !== headerH &&
        bitmap.width === headerW &&
        bitmap.height === headerH;

      if (browserDidNotRotate) {
        canvas = drawExifOriented(bitmap, bitmap.width, bitmap.height, exifOrientation);
      } else {
        canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          bitmap.close();
          throw new PipelineError('CORRUPT', 'Canvas context unavailable.');
        }
        ctx.drawImage(bitmap, 0, 0);
      }
      bitmap.close();
    } else {
      const img = await loadHtmlImageFromBlob(blob);
      if (img.naturalWidth * img.naturalHeight > MAX_PIXELS) {
        throw new PipelineError('PIXEL_LIMIT', 'Image exceeds 48 MP limit.', {
          w: img.naturalWidth,
          h: img.naturalHeight,
        });
      }
      canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new PipelineError('CORRUPT', 'Canvas context unavailable.');
      ctx.drawImage(img, 0, 0);
    }
  }

  checkAborted(options?.signal);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new PipelineError('CORRUPT', 'Canvas context unavailable.');
  const hasTransparency =
    signature.hasAlphaHeader && detectCanvasTransparency(ctx, canvas.width, canvas.height);

  // Create a lightweight preview blob URL from the upright normalized canvas
  const previewBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new PipelineError('CORRUPT', 'Preview generation failed.'))),
      hasTransparency ? 'image/png' : 'image/jpeg',
      0.9
    );
  });
  const previewUrl = URL.createObjectURL(previewBlob);

  return {
    file,
    bytes,
    signature,
    canvas,
    width: canvas.width,
    height: canvas.height,
    hasTransparency,
    exifOrientation,
    frameCount,
    selectedFrameIndex,
    metadata,
    previewUrl,
  };
}

export function releaseDecodedSource(source: DecodedSourceImage | null): void {
  if (!source) return;
  try {
    URL.revokeObjectURL(source.previewUrl);
  } catch {
    // ignore
  }
  source.canvas.width = 0;
  source.canvas.height = 0;
}

/**
 * Renders all visual transformations (crop, rotate/flip, resize, expand canvas, tone filters,
 * sharpen, rounded corners, text/image watermarks) onto a fresh canvas.
 * Shared between interactive preview (optional maxPreviewDim) and full-res export!
 */
export function renderTransformedCanvas(
  sourceCanvas: HTMLCanvasElement,
  settings: TransformSettings,
  options?: { maxPreviewDim?: number }
): { canvas: HTMLCanvasElement; wasUpscaleBlocked: boolean } {
  let working: HTMLCanvasElement = sourceCanvas;
  let ownsWorking = false;
  let wasUpscaleBlocked = false;

  const replaceWorking = (next: HTMLCanvasElement) => {
    if (ownsWorking && working !== sourceCanvas) {
      working.width = 0;
      working.height = 0;
    }
    working = next;
    ownsWorking = true;
  };

  // 1. Crop
  if (settings.cropRect) {
    const rect = clampCropRect(settings.cropRect, working.width, working.height);
    if (
      rect.x !== 0 ||
      rect.y !== 0 ||
      rect.width !== working.width ||
      rect.height !== working.height
    ) {
      const c = document.createElement('canvas');
      c.width = rect.width;
      c.height = rect.height;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(working, rect.x, rect.y, rect.width, rect.height, 0, 0, rect.width, rect.height);
      replaceWorking(c);
    }
  }

  // 2. Rotate & Flip
  if (settings.rotateDegrees !== 0 || settings.flipH || settings.flipV) {
    const { outWidth, outHeight } = computeRotatedDimensions(
      working.width,
      working.height,
      settings.rotateDegrees,
      settings.rotateEdgeBehavior
    );
    const c = document.createElement('canvas');
    c.width = outWidth;
    c.height = outHeight;
    const ctx = c.getContext('2d')!;
    if (!settings.transparentBackground && settings.outputFormat === 'image/jpeg') {
      ctx.fillStyle = settings.backgroundColor || '#ffffff';
      ctx.fillRect(0, 0, outWidth, outHeight);
    } else if (!settings.transparentBackground && settings.rotateDegrees % 90 !== 0) {
      ctx.fillStyle = settings.backgroundColor || '#ffffff';
      ctx.fillRect(0, 0, outWidth, outHeight);
    }
    ctx.save();
    ctx.translate(outWidth / 2, outHeight / 2);
    if (settings.rotateDegrees !== 0) {
      ctx.rotate((settings.rotateDegrees * Math.PI) / 180);
    }
    ctx.scale(settings.flipH ? -1 : 1, settings.flipV ? -1 : 1);
    ctx.drawImage(working, -working.width / 2, -working.height / 2);
    ctx.restore();
    replaceWorking(c);
  }

  // 3. Resize
  if (settings.enableResize) {
    const plan = computeResizePlan({
      srcWidth: working.width,
      srcHeight: working.height,
      mode: settings.resizeMode,
      targetWidth: settings.width,
      targetHeight: settings.height,
      percentage: settings.percentage,
      allowUpscale: settings.allowUpscale,
    });
    wasUpscaleBlocked = plan.wasSkippedDueToNoUpscale;
    const c = document.createElement('canvas');
    c.width = plan.canvasWidth;
    c.height = plan.canvasHeight;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (settings.resizeMode === 'pad' && !settings.transparentBackground) {
      ctx.fillStyle = settings.backgroundColor || '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.drawImage(
      working,
      plan.srcRect.x,
      plan.srcRect.y,
      plan.srcRect.width,
      plan.srcRect.height,
      plan.dstRect.x,
      plan.dstRect.y,
      plan.dstRect.width,
      plan.dstRect.height
    );
    replaceWorking(c);
  }

  // 4. Expand canvas / padding
  if (settings.padTop > 0 || settings.padRight > 0 || settings.padBottom > 0 || settings.padLeft > 0) {
    const pt = Math.max(0, Math.round(settings.padTop));
    const pr = Math.max(0, Math.round(settings.padRight));
    const pb = Math.max(0, Math.round(settings.padBottom));
    const pl = Math.max(0, Math.round(settings.padLeft));
    const c = document.createElement('canvas');
    c.width = working.width + pl + pr;
    c.height = working.height + pt + pb;
    const ctx = c.getContext('2d')!;
    if (!settings.transparentBackground) {
      ctx.fillStyle = settings.backgroundColor || '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.drawImage(working, pl, pt);
    replaceWorking(c);
  }

  // Optional reduced preview downscale BEFORE expensive pixel ops & watermarks
  const fullRefShortEdge = Math.min(working.width, working.height);
  if (
    options?.maxPreviewDim &&
    Math.max(working.width, working.height) > options.maxPreviewDim
  ) {
    const scale = options.maxPreviewDim / Math.max(working.width, working.height);
    const pw = Math.max(1, Math.round(working.width * scale));
    const ph = Math.max(1, Math.round(working.height * scale));
    const c = document.createElement('canvas');
    c.width = pw;
    c.height = ph;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(working, 0, 0, pw, ph);
    replaceWorking(c);
  }

  const currentShortEdge = Math.min(working.width, working.height);
  const previewScaleRatio = fullRefShortEdge > 0 ? currentShortEdge / fullRefShortEdge : 1;

  // 5. Tone Adjustments (brightness, contrast, saturation, grayscale, sepia, blur)
  const hasCssFilter =
    settings.brightness !== 100 ||
    settings.contrast !== 100 ||
    settings.saturation !== 100 ||
    settings.grayscale !== 0 ||
    settings.sepia !== 0 ||
    settings.blur > 0;

  if (hasCssFilter) {
    const c = document.createElement('canvas');
    c.width = working.width;
    c.height = working.height;
    const ctx = c.getContext('2d')!;
    const blurPx = settings.blur * previewScaleRatio;
    ctx.filter = [
      `brightness(${settings.brightness}%)`,
      `contrast(${settings.contrast}%)`,
      `saturate(${settings.saturation}%)`,
      `grayscale(${settings.grayscale}%)`,
      `sepia(${settings.sepia}%)`,
      blurPx > 0 ? `blur(${blurPx.toFixed(2)}px)` : '',
    ]
      .filter(Boolean)
      .join(' ');
    ctx.drawImage(working, 0, 0);
    ctx.filter = 'none';
    replaceWorking(c);
  }

  // 6. Sharpen convolution
  if (settings.sharpen > 0) {
    const c = document.createElement('canvas');
    c.width = working.width;
    c.height = working.height;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(working, 0, 0);
    const imgData = ctx.getImageData(0, 0, c.width, c.height);
    const sharpened = applySharpenConvolution(imgData.data, c.width, c.height, settings.sharpen);
    imgData.data.set(sharpened);
    ctx.putImageData(imgData, 0, 0);
    replaceWorking(c);
  }

  // 7. Rounded Corners
  if (settings.cornerRadius > 0) {
    const r = Math.min(
      Math.round(settings.cornerRadius * previewScaleRatio),
      Math.floor(Math.min(working.width, working.height) / 2)
    );
    const c = document.createElement('canvas');
    c.width = working.width;
    c.height = working.height;
    const ctx = c.getContext('2d')!;
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.lineTo(c.width - r, 0);
    ctx.quadraticCurveTo(c.width, 0, c.width, r);
    ctx.lineTo(c.width, c.height - r);
    ctx.quadraticCurveTo(c.width, c.height, c.width - r, c.height);
    ctx.lineTo(r, c.height);
    ctx.quadraticCurveTo(0, c.height, 0, c.height - r);
    ctx.lineTo(0, r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(working, 0, 0);
    replaceWorking(c);
  }

  // 8. Watermarks (Text or Image) — exact proportional placement matching preview & export
  const hasTextWatermark = settings.watermarkText.trim().length > 0;
  const hasImageWatermark = Boolean(settings.watermarkOverlayCanvas);

  if (hasTextWatermark || hasImageWatermark) {
    const c = document.createElement('canvas');
    c.width = working.width;
    c.height = working.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(working, 0, 0);
    ctx.save();
    ctx.globalAlpha = Math.max(0.05, Math.min(1, settings.watermarkOpacity / 100));

    if (hasTextWatermark) {
      const text = settings.watermarkText.trim();
      const fontSize = Math.max(
        10,
        Math.round((currentShortEdge * Math.max(4, Math.min(50, settings.watermarkScale))) / 180)
      );
      ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textBaseline = 'top';
      const metrics = ctx.measureText(text);
      const itemWidth = Math.ceil(metrics.width);
      const itemHeight = Math.ceil(fontSize * 1.2);
      const pos = computeWatermarkPlacement({
        canvasWidth: c.width,
        canvasHeight: c.height,
        itemWidth,
        itemHeight,
        anchor: settings.watermarkAnchor,
        marginPx: settings.watermarkMargin,
        referenceDimension: fullRefShortEdge,
      });

      // Subtle shadow for readability over light or dark edges
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      ctx.shadowBlur = Math.max(2, Math.round(fontSize * 0.12));
      ctx.shadowOffsetY = Math.max(1, Math.round(fontSize * 0.04));
      ctx.fillStyle = settings.watermarkColor || '#ffffff';
      ctx.fillText(text, pos.x, pos.y);
    }

    if (hasImageWatermark && settings.watermarkOverlayCanvas) {
      const ov = settings.watermarkOverlayCanvas;
      const targetOverlayW = Math.max(
        12,
        Math.round((c.width * Math.max(5, Math.min(80, settings.watermarkScale))) / 100)
      );
      const aspect = ov.height / Math.max(1, ov.width);
      const targetOverlayH = Math.max(12, Math.round(targetOverlayW * aspect));
      const pos = computeWatermarkPlacement({
        canvasWidth: c.width,
        canvasHeight: c.height,
        itemWidth: targetOverlayW,
        itemHeight: targetOverlayH,
        anchor: settings.watermarkAnchor,
        marginPx: settings.watermarkMargin,
        referenceDimension: fullRefShortEdge,
      });
      ctx.drawImage(ov, pos.x, pos.y, targetOverlayW, targetOverlayH);
    }

    ctx.restore();
    replaceWorking(c);
  }

  // Ensure caller receives a fresh owned canvas
  if (!ownsWorking) {
    const copy = document.createElement('canvas');
    copy.width = working.width;
    copy.height = working.height;
    const ctx = copy.getContext('2d')!;
    ctx.drawImage(working, 0, 0);
    return { canvas: copy, wasUpscaleBlocked };
  }

  return { canvas: working, wasUpscaleBlocked };
}

function flattenCanvasForOpaqueFormat(
  canvas: HTMLCanvasElement,
  backgroundColor: string
): HTMLCanvasElement {
  const flat = document.createElement('canvas');
  flat.width = canvas.width;
  flat.height = canvas.height;
  const ctx = flat.getContext('2d')!;
  ctx.fillStyle = backgroundColor || '#ffffff';
  ctx.fillRect(0, 0, flat.width, flat.height);
  ctx.drawImage(canvas, 0, 0);
  return flat;
}

async function encodeCanvasToBlob(
  canvas: HTMLCanvasElement,
  format: OutputFormat,
  quality: number,
  pngColors: number,
  backgroundColor: string
): Promise<Blob> {
  if (format === 'image/bmp') {
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const bmpBytes = encodeBmpFromRgba(imgData.data, canvas.width, canvas.height, hexToRgb(backgroundColor));
    const copy = new Uint8Array(bmpBytes.byteLength);
    copy.set(bmpBytes);
    return new Blob([copy.buffer], { type: 'image/bmp' });
  }

  if (format === 'image/png') {
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return encodePngLocally(imgData, pngColors);
  }

  if (format === 'image/avif') {
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return await encodeAvifLocally(imgData, quality);
  }

  const targetCanvas =
    format === 'image/jpeg' ? flattenCanvasForOpaqueFormat(canvas, backgroundColor) : canvas;

  const blob = await new Promise<Blob | null>((resolve) => {
    targetCanvas.toBlob(
      (b) => resolve(b),
      format,
      Math.max(0.05, Math.min(1, quality / 100))
    );
  });

  if (targetCanvas !== canvas) {
    targetCanvas.width = 0;
    targetCanvas.height = 0;
  }

  if (!blob) {
    throw new PipelineError('ENCODER_UNAVAILABLE', `Browser could not encode ${format}.`, {
      format,
    });
  }

  // Strictly verify browser did not silently fall back to PNG bytes!
  const headerBytes = new Uint8Array(await blob.slice(0, 64).arrayBuffer());
  const detected = detectSignature(headerBytes);
  const expected = expectedInputFormatForOutput(format);
  if (detected.format !== expected) {
    throw new PipelineError(
      'ENCODER_UNAVAILABLE',
      `Encoder returned ${detected.format} instead of requested ${expected}.`,
      { format }
    );
  }

  return blob;
}

/**
 * Verifies the encoded output by inspecting its binary signature and decoding it back
 * to confirm dimensions and integrity before enabling download.
 */
async function validateEncodedOutput(
  blob: Blob,
  expectedFormat: OutputFormat,
  expectedWidth: number,
  expectedHeight: number
): Promise<SignatureInspection> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const sig = detectSignature(bytes);
  const expected = expectedInputFormatForOutput(expectedFormat);

  if (!sig.valid || sig.format !== expected) {
    throw new PipelineError(
      'ENCODER_UNAVAILABLE',
      `Output validation failed: expected ${expected}, detected ${sig.format}.`,
      { format: expectedFormat }
    );
  }

  // Reopen check for non-AVIF (and native/WASM decode for AVIF)
  if (expectedFormat === 'image/avif') {
    try {
      const bitmap = await createImageBitmap(blob);
      const w = bitmap.width;
      const h = bitmap.height;
      bitmap.close();
      if (w !== expectedWidth || h !== expectedHeight) {
        throw new PipelineError('CORRUPT', 'Exported AVIF dimensions did not match expected output.');
      }
    } catch (err) {
      if (err instanceof PipelineError) throw err;
      const decoded = await decodeAvifLocally(bytes);
      if (decoded.width !== expectedWidth || decoded.height !== expectedHeight) {
        throw new PipelineError('CORRUPT', 'Exported AVIF dimensions did not match expected output.');
      }
    }
  } else {
    const bitmap = await createImageBitmap(blob);
    const w = bitmap.width;
    const h = bitmap.height;
    bitmap.close();
    if (w !== expectedWidth || h !== expectedHeight) {
      throw new PipelineError('CORRUPT', 'Exported image dimensions did not match expected output.');
    }
  }

  return sig;
}

/**
 * Executes the full shared export pipeline with cancellation safety, target-size search,
 * output validation, and optional post-export metadata removal verification.
 */
export async function processImageExport(
  source: DecodedSourceImage,
  settings: TransformSettings,
  signal?: AbortSignal
): Promise<ProcessResult> {
  const started = performance.now();
  checkAborted(signal);

  const outputFormat = settings.outputFormat;
  const ext = extensionForOutputFormat(outputFormat);
  const fileName = `${sanitizeBaseName(source.file.name)}.${ext}`;

  // Target-size check: if file is ALREADY smaller than target (decimal KB) and user did not force re-encode
  const targetBytes =
    settings.targetSizeKB && settings.targetSizeKB > 0
      ? Math.round(settings.targetSizeKB * 1000)
      : null;

  if (
    targetBytes !== null &&
    source.file.size <= targetBytes &&
    !settings.forceReencodeWhenUnderTarget
  ) {
    const sameFormat = source.signature.mime === outputFormat;
    if (sameFormat) {
      const passthroughBlob = new Blob([source.bytes.slice().buffer], { type: outputFormat });
      const url = URL.createObjectURL(passthroughBlob);
      return {
        blob: passthroughBlob,
        url,
        fileName,
        outputFormat,
        detectedOutputSignature: source.signature,
        inputBytes: source.file.size,
        outputBytes: passthroughBlob.size,
        width: source.width,
        height: source.height,
        elapsedMs: Math.round(performance.now() - started),
        alreadyUnderTarget: true,
        targetNotMet: false,
      };
    }
  }

  const { canvas: renderedCanvas, wasUpscaleBlocked } = renderTransformedCanvas(
    source.canvas,
    settings
  );
  checkAborted(signal);

  let finalCanvas = renderedCanvas;
  let finalBlob: Blob;
  let achievedQuality = settings.quality;
  let targetNotMet = false;

  try {
    if (targetBytes !== null && (outputFormat === 'image/jpeg' || outputFormat === 'image/webp')) {
      // Quality-first binary search (15..95)
      let low = 15;
      let high = 95;
      let bestUnder: { blob: Blob; quality: number } | null = null;
      let smallestAttempt: { blob: Blob; quality: number } | null = null;

      for (let step = 0; step < 7; step++) {
        checkAborted(signal);
        const mid = Math.round((low + high) / 2);
        const attempt = await encodeCanvasToBlob(
          finalCanvas,
          outputFormat,
          mid,
          settings.pngColors,
          settings.backgroundColor
        );
        if (!smallestAttempt || attempt.size < smallestAttempt.blob.size) {
          smallestAttempt = { blob: attempt, quality: mid };
        }
        if (attempt.size <= targetBytes) {
          bestUnder = { blob: attempt, quality: mid };
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }

      if (bestUnder) {
        finalBlob = bestUnder.blob;
        achievedQuality = bestUnder.quality;
      } else if (settings.allowResizeForTarget) {
        // User explicitly enabled dimension reduction when quality alone cannot meet target
        let scale = 0.85;
        let solved: Blob | null = null;
        while (scale >= 0.25 && !solved) {
          checkAborted(signal);
          const scaledW = Math.max(64, Math.round(renderedCanvas.width * scale));
          const scaledH = Math.max(64, Math.round(renderedCanvas.height * scale));
          const scaledCanvas = document.createElement('canvas');
          scaledCanvas.width = scaledW;
          scaledCanvas.height = scaledH;
          const sCtx = scaledCanvas.getContext('2d')!;
          sCtx.imageSmoothingEnabled = true;
          sCtx.imageSmoothingQuality = 'high';
          sCtx.drawImage(renderedCanvas, 0, 0, scaledW, scaledH);

          const attempt = await encodeCanvasToBlob(
            scaledCanvas,
            outputFormat,
            68,
            settings.pngColors,
            settings.backgroundColor
          );
          if (attempt.size <= targetBytes) {
            if (finalCanvas !== renderedCanvas) {
              finalCanvas.width = 0;
              finalCanvas.height = 0;
            }
            finalCanvas = scaledCanvas;
            solved = attempt;
            achievedQuality = 68;
          } else {
            // Try lower quality at this scale too
            const lowQAttempt = await encodeCanvasToBlob(
              scaledCanvas,
              outputFormat,
              40,
              settings.pngColors,
              settings.backgroundColor
            );
            if (lowQAttempt.size <= targetBytes) {
              if (finalCanvas !== renderedCanvas) {
                finalCanvas.width = 0;
                finalCanvas.height = 0;
              }
              finalCanvas = scaledCanvas;
              solved = lowQAttempt;
              achievedQuality = 40;
            } else {
              if (!smallestAttempt || lowQAttempt.size < smallestAttempt.blob.size) {
                smallestAttempt = { blob: lowQAttempt, quality: 40 };
                if (finalCanvas !== renderedCanvas) {
                  finalCanvas.width = 0;
                  finalCanvas.height = 0;
                }
                finalCanvas = scaledCanvas;
              } else {
                scaledCanvas.width = 0;
                scaledCanvas.height = 0;
              }
              scale -= 0.15;
            }
          }
        }
        if (solved) {
          finalBlob = solved;
        } else {
          finalBlob = smallestAttempt!.blob;
          achievedQuality = smallestAttempt!.quality;
          targetNotMet = true;
        }
      } else {
        // Honest reporting: do not silently shrink dimensions without user permission
        finalBlob = smallestAttempt!.blob;
        achievedQuality = smallestAttempt!.quality;
        targetNotMet = true;
      }
    } else {
      finalBlob = await encodeCanvasToBlob(
        finalCanvas,
        outputFormat,
        settings.quality,
        settings.pngColors,
        settings.backgroundColor
      );
      if (targetBytes !== null && finalBlob.size > targetBytes) {
        targetNotMet = true;
      }
    }

    checkAborted(signal);

    const outW = finalCanvas.width;
    const outH = finalCanvas.height;
    const detectedOutputSignature = await validateEncodedOutput(
      finalBlob,
      outputFormat,
      outW,
      outH
    );

    let metadataVerification: MetadataRemovalVerification | undefined;
    if (settings.verifyMetadataRemoval) {
      const outBytes = new Uint8Array(await finalBlob.arrayBuffer());
      const afterReport = await inspectMetadataFromBytes(outBytes);
      metadataVerification = compareMetadataRemoval(source.metadata, afterReport);
    }

    const url = URL.createObjectURL(finalBlob);

    return {
      blob: finalBlob,
      url,
      fileName,
      outputFormat,
      detectedOutputSignature,
      inputBytes: source.file.size,
      outputBytes: finalBlob.size,
      width: outW,
      height: outH,
      elapsedMs: Math.round(performance.now() - started),
      alreadyUnderTarget: false,
      targetNotMet,
      achievedQuality,
      wasUpscaleBlocked,
      metadataVerification,
    };
  } finally {
    if (finalCanvas !== renderedCanvas) {
      finalCanvas.width = 0;
      finalCanvas.height = 0;
    }
    renderedCanvas.width = 0;
    renderedCanvas.height = 0;
  }
}

/**
 * Renders the unified Photo Editor v2 cumulative pipeline onto a fresh canvas:
 *   1. Applied geometry steps in exact sequence (Crop, Rotate ±90°, Flip H/V)
 *   2. Custom arbitrary rotation (expand or crop edges, respecting transparency/background)
 *   3. Pixel Resize
 *   4. Canvas Expansion / Padding & Background Color / Transparency
 *   5. Optional preview downscale (strictly omitted during final export)
 *   6. Tone & Color Adjustments (Brightness, Contrast, Saturation, Grayscale, Sepia, Blur)
 *   7. Sharpen convolution
 *   8. Rounded Corners clip (with optional opaque matte when transparentBackground=false)
 *   9. Text and/or Image Watermark (scaled proportionally to final output short edge)
 */
export function renderEditorCanvas(
  sourceCanvas: HTMLCanvasElement,
  snapshot: EditorSnapshot,
  overlayCanvas?: HTMLCanvasElement | null,
  options?: { maxPreviewDim?: number; geometryOnly?: boolean }
): HTMLCanvasElement {
  let working: HTMLCanvasElement = sourceCanvas;
  let ownsWorking = false;

  const replaceWorking = (next: HTMLCanvasElement) => {
    if (ownsWorking && working !== sourceCanvas) {
      working.width = 0;
      working.height = 0;
    }
    working = next;
    ownsWorking = true;
  };

  const bgColor = snapshot.canvas.backgroundColor || snapshot.exportSettings.backgroundColor || '#ffffff';
  const keepTransparent =
    snapshot.canvas.transparentBackground && snapshot.exportSettings.format !== 'image/jpeg';

  // 1. Apply cumulative Crop, 90° Rotate, and Flip H/V steps in exact order
  for (const step of snapshot.geometrySteps) {
    if (step.type === 'crop') {
      const rect = clampCropRect(step.rect, working.width, working.height);
      if (
        rect.x !== 0 ||
        rect.y !== 0 ||
        rect.width !== working.width ||
        rect.height !== working.height
      ) {
        const c = document.createElement('canvas');
        c.width = rect.width;
        c.height = rect.height;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(working, rect.x, rect.y, rect.width, rect.height, 0, 0, rect.width, rect.height);
        replaceWorking(c);
      }
    } else if (step.type === 'rotate') {
      const { outWidth, outHeight } = computeRotatedDimensions(
        working.width,
        working.height,
        step.delta,
        'expand'
      );
      const c = document.createElement('canvas');
      c.width = outWidth;
      c.height = outHeight;
      const ctx = c.getContext('2d')!;
      ctx.save();
      ctx.translate(outWidth / 2, outHeight / 2);
      ctx.rotate((step.delta * Math.PI) / 180);
      ctx.drawImage(working, -working.width / 2, -working.height / 2);
      ctx.restore();
      replaceWorking(c);
    } else if (step.type === 'flip') {
      const c = document.createElement('canvas');
      c.width = working.width;
      c.height = working.height;
      const ctx = c.getContext('2d')!;
      ctx.save();
      ctx.translate(step.axis === 'h' ? c.width : 0, step.axis === 'v' ? c.height : 0);
      ctx.scale(step.axis === 'h' ? -1 : 1, step.axis === 'v' ? -1 : 1);
      ctx.drawImage(working, 0, 0);
      ctx.restore();
      replaceWorking(c);
    }
  }

  // 2. Custom Rotation (non-destructive angle slider -180..180)
  if (!options?.geometryOnly && snapshot.customRotation.angle !== 0) {
    const { outWidth, outHeight } = computeRotatedDimensions(
      working.width,
      working.height,
      snapshot.customRotation.angle,
      snapshot.customRotation.edgeBehavior
    );
    const c = document.createElement('canvas');
    c.width = outWidth;
    c.height = outHeight;
    const ctx = c.getContext('2d')!;
    if (!keepTransparent) {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, outWidth, outHeight);
    }
    ctx.save();
    ctx.translate(outWidth / 2, outHeight / 2);
    ctx.rotate((snapshot.customRotation.angle * Math.PI) / 180);
    ctx.drawImage(working, -working.width / 2, -working.height / 2);
    ctx.restore();
    replaceWorking(c);
  }

  // 3. Resize (unless rendering geometry-only base for interactive crop overlay)
  if (!options?.geometryOnly && snapshot.resize.enabled) {
    const targetWidth = clampEditorDimension(snapshot.resize.width);
    const targetHeight = clampEditorDimension(snapshot.resize.height);
    const plan = computeResizePlan({
      srcWidth: working.width,
      srcHeight: working.height,
      mode: 'exact',
      targetWidth,
      targetHeight,
      percentage: 100,
      allowUpscale: true,
    });
    const c = document.createElement('canvas');
    c.width = plan.canvasWidth;
    c.height = plan.canvasHeight;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      working,
      plan.srcRect.x,
      plan.srcRect.y,
      plan.srcRect.width,
      plan.srcRect.height,
      plan.dstRect.x,
      plan.dstRect.y,
      plan.dstRect.width,
      plan.dstRect.height
    );
    replaceWorking(c);
  }

  // 4. Canvas expansion / padding & background fill
  if (!options?.geometryOnly) {
    const pt = Math.max(0, Math.round(snapshot.canvas.padTop));
    const pr = Math.max(0, Math.round(snapshot.canvas.padRight));
    const pb = Math.max(0, Math.round(snapshot.canvas.padBottom));
    const pl = Math.max(0, Math.round(snapshot.canvas.padLeft));
    if (pt > 0 || pr > 0 || pb > 0 || pl > 0) {
      const c = document.createElement('canvas');
      c.width = working.width + pl + pr;
      c.height = working.height + pt + pb;
      const ctx = c.getContext('2d')!;
      if (!keepTransparent) {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, c.width, c.height);
      }
      ctx.drawImage(working, pl, pt);
      replaceWorking(c);
    } else if (!keepTransparent && snapshot.canvas.cornerRadius === 0) {
      // Composite transparent source pixels onto selected matte color when transparency is disabled
      const c = document.createElement('canvas');
      c.width = working.width;
      c.height = working.height;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(working, 0, 0);
      replaceWorking(c);
    }
  }

  // 5. Optional preview downscale (preserves fullRefShortEdge so blur, radius, and watermark match export)
  const fullRefShortEdge = Math.min(working.width, working.height);
  if (
    options?.maxPreviewDim &&
    Math.max(working.width, working.height) > options.maxPreviewDim
  ) {
    const scale = options.maxPreviewDim / Math.max(working.width, working.height);
    const pw = Math.max(1, Math.round(working.width * scale));
    const ph = Math.max(1, Math.round(working.height * scale));
    const c = document.createElement('canvas');
    c.width = pw;
    c.height = ph;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(working, 0, 0, pw, ph);
    replaceWorking(c);
  }

  const currentShortEdge = Math.min(working.width, working.height);
  const previewScaleRatio = fullRefShortEdge > 0 ? currentShortEdge / fullRefShortEdge : 1;

  // 6. Tone Adjustments (brightness, contrast, saturation, grayscale, sepia, blur)
  if (!options?.geometryOnly) {
    const adj = snapshot.adjustments;
    const hasCssFilter =
      adj.brightness !== 100 ||
      adj.contrast !== 100 ||
      adj.saturation !== 100 ||
      adj.grayscale !== 0 ||
      adj.sepia !== 0 ||
      adj.blur > 0;

    if (hasCssFilter) {
      const c = document.createElement('canvas');
      c.width = working.width;
      c.height = working.height;
      const ctx = c.getContext('2d')!;
      const blurPx = adj.blur * previewScaleRatio;
      ctx.filter = [
        `brightness(${adj.brightness}%)`,
        `contrast(${adj.contrast}%)`,
        `saturate(${adj.saturation}%)`,
        `grayscale(${adj.grayscale}%)`,
        `sepia(${adj.sepia}%)`,
        blurPx > 0 ? `blur(${blurPx.toFixed(2)}px)` : '',
      ]
        .filter(Boolean)
        .join(' ');
      ctx.drawImage(working, 0, 0);
      ctx.filter = 'none';
      replaceWorking(c);
    }

    // 7. Sharpen convolution
    if (adj.sharpen > 0) {
      const c = document.createElement('canvas');
      c.width = working.width;
      c.height = working.height;
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(working, 0, 0);
      const imgData = ctx.getImageData(0, 0, c.width, c.height);
      const sharpened = applySharpenConvolution(imgData.data, c.width, c.height, adj.sharpen);
      imgData.data.set(sharpened);
      ctx.putImageData(imgData, 0, 0);
      replaceWorking(c);
    }

    // 8. Rounded Corners
    if (snapshot.canvas.cornerRadius > 0) {
      const r = Math.min(
        Math.round(snapshot.canvas.cornerRadius * previewScaleRatio),
        Math.floor(Math.min(working.width, working.height) / 2)
      );
      const c = document.createElement('canvas');
      c.width = working.width;
      c.height = working.height;
      const ctx = c.getContext('2d')!;
      if (!keepTransparent) {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, c.width, c.height);
      }
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(r, 0);
      ctx.lineTo(c.width - r, 0);
      ctx.quadraticCurveTo(c.width, 0, c.width, r);
      ctx.lineTo(c.width, c.height - r);
      ctx.quadraticCurveTo(c.width, c.height, c.width - r, c.height);
      ctx.lineTo(r, c.height);
      ctx.quadraticCurveTo(0, c.height, 0, c.height - r);
      ctx.lineTo(0, r);
      ctx.quadraticCurveTo(0, 0, r, 0);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(working, 0, 0);
      ctx.restore();
      replaceWorking(c);
    }

    // 9. Watermarks (Text + optional Image overlay)
    const text = snapshot.watermark.text.trim();
    const hasText = text.length > 0;
    const hasImg = Boolean(snapshot.watermark.hasImageOverlay && overlayCanvas);

    if (hasText || hasImg) {
      const c = document.createElement('canvas');
      c.width = working.width;
      c.height = working.height;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(working, 0, 0);
      ctx.save();
      ctx.globalAlpha = Math.max(0.05, Math.min(1, snapshot.watermark.opacity / 100));

      if (hasText) {
        const fontSize = Math.max(
          10,
          Math.round((currentShortEdge * Math.max(4, Math.min(50, snapshot.watermark.scale))) / 180)
        );
        ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
        ctx.textBaseline = 'top';
        const metrics = ctx.measureText(text);
        const itemWidth = Math.ceil(metrics.width);
        const itemHeight = Math.ceil(fontSize * 1.2);
        const pos = computeWatermarkPlacement({
          canvasWidth: c.width,
          canvasHeight: c.height,
          itemWidth,
          itemHeight,
          anchor: snapshot.watermark.anchor,
          marginPx: snapshot.watermark.margin,
          referenceDimension: fullRefShortEdge,
        });
        ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
        ctx.shadowBlur = Math.max(2, Math.round(fontSize * 0.12));
        ctx.shadowOffsetY = Math.max(1, Math.round(fontSize * 0.04));
        ctx.fillStyle = snapshot.watermark.color || '#ffffff';
        ctx.fillText(text, pos.x, pos.y);
      }

      if (hasImg && overlayCanvas) {
        const targetOverlayW = Math.max(
          12,
          Math.round((c.width * Math.max(5, Math.min(80, snapshot.watermark.scale))) / 100)
        );
        const aspect = overlayCanvas.height / Math.max(1, overlayCanvas.width);
        const targetOverlayH = Math.max(12, Math.round(targetOverlayW * aspect));
        const pos = computeWatermarkPlacement({
          canvasWidth: c.width,
          canvasHeight: c.height,
          itemWidth: targetOverlayW,
          itemHeight: targetOverlayH,
          anchor: snapshot.watermark.anchor,
          marginPx: snapshot.watermark.margin,
          referenceDimension: fullRefShortEdge,
        });
        ctx.drawImage(overlayCanvas, pos.x, pos.y, targetOverlayW, targetOverlayH);
      }

      ctx.restore();
      replaceWorking(c);
    }
  }

  if (!ownsWorking) {
    const copy = document.createElement('canvas');
    copy.width = working.width;
    copy.height = working.height;
    const ctx = copy.getContext('2d')!;
    ctx.drawImage(working, 0, 0);
    return copy;
  }

  return working;
}

/**
 * Exports the unified Photo Editor session at full original-source resolution
 * using the existing format encoders and signature/dimension validator.
 */
export async function exportEditorImage(
  source: DecodedSourceImage,
  snapshot: EditorSnapshot,
  overlayCanvas?: HTMLCanvasElement | null,
  signal?: AbortSignal
): Promise<ProcessResult> {
  const started = performance.now();
  checkAborted(signal);

  const outputFormat = snapshot.exportSettings.format;
  const fileName = buildEditedFilename(source.file.name, outputFormat);
  const fullCanvas = renderEditorCanvas(source.canvas, snapshot, overlayCanvas);
  const bgColor = snapshot.canvas.backgroundColor || snapshot.exportSettings.backgroundColor || '#ffffff';

  try {
    checkAborted(signal);
    const blob = await encodeCanvasToBlob(
      fullCanvas,
      outputFormat,
      snapshot.exportSettings.quality,
      0,
      bgColor
    );
    checkAborted(signal);

    const outW = fullCanvas.width;
    const outH = fullCanvas.height;
    const detectedOutputSignature = await validateEncodedOutput(blob, outputFormat, outW, outH);
    const url = URL.createObjectURL(blob);

    return {
      blob,
      url,
      fileName,
      outputFormat,
      detectedOutputSignature,
      inputBytes: source.file.size,
      outputBytes: blob.size,
      width: outW,
      height: outH,
      elapsedMs: Math.round(performance.now() - started),
      alreadyUnderTarget: false,
      targetNotMet: false,
      achievedQuality: snapshot.exportSettings.quality,
      wasUpscaleBlocked: false,
    };
  } finally {
    fullCanvas.width = 0;
    fullCanvas.height = 0;
  }
}
