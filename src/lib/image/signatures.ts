import type { ImageInputFormat, OutputFormat } from '@/lib/tools/types';

export const MAX_FILE_BYTES = 50_000_000; // 50 MB (decimal)
export const MAX_PIXELS = 48_000_000; // 48 megapixels (e.g. 8000 x 6000)

export interface SignatureInspection {
  format: ImageInputFormat | 'unknown';
  mime: string;
  extension: string;
  valid: boolean;
  isAnimated: boolean;
  frameCount: number;
  hasAlphaHeader: boolean;
  headerWidth?: number;
  headerHeight?: number;
  notes: string[];
}

export interface SvgSanitizeResult {
  safe: boolean;
  sanitizedSvg?: string;
  width?: number;
  height?: number;
  blockedReason?: string;
}

function readAscii(bytes: Uint8Array, start: number, length: number): string {
  let out = '';
  const end = Math.min(bytes.length, start + length);
  for (let i = start; i < end; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function readUInt32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) >>> 0) +
    (bytes[offset + 1] << 16) +
    (bytes[offset + 2] << 8) +
    bytes[offset + 3]
  );
}

function readUInt32LE(bytes: Uint8Array, offset: number): number {
  return (
    bytes[offset] +
    (bytes[offset + 1] << 8) +
    (bytes[offset + 2] << 16) +
    ((bytes[offset + 3] << 24) >>> 0)
  );
}

function readUInt16LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] + (bytes[offset + 1] << 8);
}

function countGifFrames(bytes: Uint8Array): number {
  if (bytes.length < 13) return 1;
  let pos = 6; // skip GIF87a/GIF89a
  const packed = bytes[pos + 4];
  pos += 7; // logical screen descriptor
  if (packed & 0x80) {
    const gctSize = 3 * (1 << ((packed & 0x07) + 1));
    pos += gctSize;
  }

  let frames = 0;
  while (pos < bytes.length) {
    const blockId = bytes[pos++];
    if (blockId === 0x3b) {
      break; // Trailer
    }
    if (blockId === 0x2c) {
      // Image Descriptor
      frames += 1;
      if (pos + 9 > bytes.length) break;
      const imgPacked = bytes[pos + 8];
      pos += 9;
      if (imgPacked & 0x80) {
        pos += 3 * (1 << ((imgPacked & 0x07) + 1));
      }
      pos += 1; // LZW min code size
      while (pos < bytes.length) {
        const subLen = bytes[pos++];
        if (subLen === 0) break;
        pos += subLen;
      }
    } else if (blockId === 0x21) {
      // Extension block
      pos += 1; // label
      while (pos < bytes.length) {
        const subLen = bytes[pos++];
        if (subLen === 0) break;
        pos += subLen;
      }
    } else {
      break;
    }
  }
  return Math.max(1, frames);
}

function inspectWebP(bytes: Uint8Array): {
  isAnimated: boolean;
  hasAlpha: boolean;
  width?: number;
  height?: number;
} {
  let isAnimated = false;
  let hasAlpha = false;
  let width: number | undefined;
  let height: number | undefined;

  if (bytes.length >= 30) {
    const chunk = readAscii(bytes, 12, 4);
    if (chunk === 'VP8X') {
      const flags = bytes[20];
      hasAlpha = Boolean(flags & 0x10);
      isAnimated = Boolean(flags & 0x02);
      width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
      height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
    } else if (chunk === 'VP8L' && bytes.length >= 25) {
      const b0 = bytes[21];
      const b1 = bytes[22];
      const b2 = bytes[23];
      const b3 = bytes[24];
      width = 1 + (((b1 & 0x3f) << 8) | b0);
      height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
      hasAlpha = Boolean(b3 & 0x10);
    } else if (chunk === 'VP8 ' && bytes.length >= 30) {
      width = readUInt16LE(bytes, 26) & 0x3fff;
      height = readUInt16LE(bytes, 28) & 0x3fff;
    }
  }

  return { isAnimated, hasAlpha, width, height };
}

function inspectJpegDimensions(bytes: Uint8Array): { width?: number; height?: number } {
  let pos = 2;
  while (pos + 4 < bytes.length) {
    if (bytes[pos] !== 0xff) {
      pos += 1;
      continue;
    }
    const marker = bytes[pos + 1];
    pos += 2;
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue;
    if (pos + 2 > bytes.length) break;
    const len = (bytes[pos] << 8) | bytes[pos + 1];
    if (len < 2 || pos + len > bytes.length) break;
    // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
    if (
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf)
    ) {
      if (pos + 7 < bytes.length) {
        const height = (bytes[pos + 3] << 8) | bytes[pos + 4];
        const width = (bytes[pos + 5] << 8) | bytes[pos + 6];
        return { width, height };
      }
    }
    pos += len;
  }
  return {};
}

export function detectSignature(bytes: Uint8Array): SignatureInspection {
  const notes: string[] = [];

  if (bytes.length === 0) {
    return {
      format: 'unknown',
      mime: 'application/octet-stream',
      extension: '',
      valid: false,
      isAnimated: false,
      frameCount: 0,
      hasAlphaHeader: false,
      notes: ['Empty 0-byte buffer'],
    };
  }

  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    const dims = inspectJpegDimensions(bytes);
    return {
      format: 'jpeg',
      mime: 'image/jpeg',
      extension: 'jpg',
      valid: true,
      isAnimated: false,
      frameCount: 1,
      hasAlphaHeader: false,
      headerWidth: dims.width,
      headerHeight: dims.height,
      notes,
    };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 26 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    const width = readUInt32BE(bytes, 16);
    const height = readUInt32BE(bytes, 20);
    const colorType = bytes[25];
    const hasAlphaHeader = colorType === 4 || colorType === 6 || colorType === 3;
    // Check for acTL chunk (APNG)
    const headStr = readAscii(bytes, 0, Math.min(bytes.length, 4096));
    const isAnimated = headStr.includes('acTL');
    if (isAnimated) notes.push('APNG animation chunk detected');
    return {
      format: 'png',
      mime: 'image/png',
      extension: 'png',
      valid: width > 0 && height > 0,
      isAnimated,
      frameCount: isAnimated ? 2 : 1,
      hasAlphaHeader,
      headerWidth: width,
      headerHeight: height,
      notes,
    };
  }

  // GIF: GIF87a or GIF89a
  if (bytes.length >= 13 && (readAscii(bytes, 0, 6) === 'GIF87a' || readAscii(bytes, 0, 6) === 'GIF89a')) {
    const width = readUInt16LE(bytes, 6);
    const height = readUInt16LE(bytes, 8);
    const frameCount = countGifFrames(bytes);
    return {
      format: 'gif',
      mime: 'image/gif',
      extension: 'gif',
      valid: width > 0 && height > 0,
      isAnimated: frameCount > 1,
      frameCount,
      hasAlphaHeader: true,
      headerWidth: width,
      headerHeight: height,
      notes: frameCount > 1 ? [`Animated GIF with ${frameCount} frames`] : [],
    };
  }

  // WebP: RIFF....WEBP
  if (bytes.length >= 16 && readAscii(bytes, 0, 4) === 'RIFF' && readAscii(bytes, 8, 4) === 'WEBP') {
    const info = inspectWebP(bytes);
    return {
      format: 'webp',
      mime: 'image/webp',
      extension: 'webp',
      valid: true,
      isAnimated: info.isAnimated,
      frameCount: info.isAnimated ? 2 : 1,
      hasAlphaHeader: info.hasAlpha,
      headerWidth: info.width,
      headerHeight: info.height,
      notes: info.isAnimated ? ['Animated WebP container detected'] : [],
    };
  }

  // BMP: BM
  if (bytes.length >= 26 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    const width = readUInt32LE(bytes, 18);
    const rawHeight = bytes[22] | (bytes[23] << 8) | (bytes[24] << 16) | (bytes[25] << 24);
    const height = Math.abs(rawHeight);
    return {
      format: 'bmp',
      mime: 'image/bmp',
      extension: 'bmp',
      valid: width > 0 && height > 0,
      isAnimated: false,
      frameCount: 1,
      hasAlphaHeader: false,
      headerWidth: width,
      headerHeight: height,
      notes,
    };
  }

  // ISO BMFF (AVIF / HEIC / HEIF): offset 4..8 === 'ftyp'
  if (bytes.length >= 16 && readAscii(bytes, 4, 4) === 'ftyp') {
    const boxSize = Math.min(bytes.length, Math.max(16, readUInt32BE(bytes, 0)));
    const brands = readAscii(bytes, 8, boxSize - 8);
    const majorBrand = readAscii(bytes, 8, 4);

    if (majorBrand === 'avif' || majorBrand === 'avis' || brands.includes('avif') || brands.includes('avis')) {
      const isAnimated = majorBrand === 'avis' || brands.includes('avis');
      return {
        format: 'avif',
        mime: 'image/avif',
        extension: 'avif',
        valid: true,
        isAnimated,
        frameCount: isAnimated ? 2 : 1,
        hasAlphaHeader: true,
        notes: isAnimated ? ['Animated AVIF sequence detected'] : [],
      };
    }

    if (
      ['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1', 'heim', 'heis'].some(
        (b) => majorBrand === b || brands.includes(b)
      )
    ) {
      const isAnimated = majorBrand === 'msf1' || brands.includes('msf1');
      return {
        format: 'heic',
        mime: 'image/heic',
        extension: 'heic',
        valid: true,
        isAnimated,
        frameCount: isAnimated ? 2 : 1,
        hasAlphaHeader: true,
        notes: [`ISO BMFF brand: ${majorBrand}`],
      };
    }
  }

  // SVG text check
  const prefix = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(0, Math.min(bytes.length, 1024)))
    .trimStart();
  if (prefix.startsWith('<svg') || (prefix.startsWith('<?xml') && prefix.includes('<svg'))) {
    return {
      format: 'svg',
      mime: 'image/svg+xml',
      extension: 'svg',
      valid: true,
      isAnimated: false,
      frameCount: 1,
      hasAlphaHeader: true,
      notes: ['Vector SVG input (requires strict sanitization prior to rasterization)'],
    };
  }

  return {
    format: 'unknown',
    mime: 'application/octet-stream',
    extension: '',
    valid: false,
    isAnimated: false,
    frameCount: 0,
    hasAlphaHeader: false,
    notes: ['Unrecognized binary file signature'],
  };
}

export function sanitizeSvg(rawSvg: string): SvgSanitizeResult {
  const trimmed = rawSvg.trim();
  if (!trimmed || !/<svg[\s>]/i.test(trimmed)) {
    return { safe: false, blockedReason: 'Missing root <svg> element' };
  }

  // Strictly block active scripts, foreignObject, iframe, object, embed, event handlers, javascript: URIs, and external resources
  const forbiddenElementPatterns: Array<[RegExp, string]> = [
    [/<script[\s>]/i, '<script> element'],
    [/<foreignObject[\s>]/i, '<foreignObject> element'],
    [/<iframe[\s>]/i, '<iframe> element'],
    [/<object[\s>]/i, '<object> element'],
    [/<embed[\s>]/i, '<embed> element'],
    [/<audio[\s>]/i, '<audio> element'],
    [/<video[\s>]/i, '<video> element'],
    [/<animate[\s>]/i, 'SMIL animation element'],
    [/<set[\s>]/i, 'SMIL <set> element'],
    [/<!ENTITY/i, 'XML entity expansion'],
    [/<!DOCTYPE/i, 'XML DOCTYPE declaration'],
  ];

  for (const [pattern, label] of forbiddenElementPatterns) {
    if (pattern.test(trimmed)) {
      return { safe: false, blockedReason: `Contains forbidden ${label}` };
    }
  }

  // Block inline event handlers (onload=, onclick=, onerror=, etc.)
  if (/\son[a-z]+\s*=/i.test(trimmed)) {
    return { safe: false, blockedReason: 'Contains inline event handler attribute (on*)' };
  }

  // Block javascript:, vbscript:, or data:text/html
  if (/(?:javascript|vbscript)\s*:/i.test(trimmed) || /data\s*:\s*text\/html/i.test(trimmed)) {
    return { safe: false, blockedReason: 'Contains executable URI scheme' };
  }

  // Block external URLs in href, xlink:href, src, or CSS url(...)
  // Allow xmlns="http://www.w3.org/2000/svg" and xmlns:xlink="http://www.w3.org/1999/xlink"
  const withoutXmlns = trimmed
    .replace(/xmlns(?::[a-z0-9_-]+)?\s*=\s*["'][^"']*["']/gi, '');

  if (/(?:href|src)\s*=\s*["']\s*(?:https?:|\/\/|ftp:|file:)/i.test(withoutXmlns)) {
    return { safe: false, blockedReason: 'References external resource URL in href/src' };
  }

  if (/url\(\s*["']?\s*(?:https?:|\/\/|ftp:|file:|data:)/i.test(withoutXmlns)) {
    return { safe: false, blockedReason: 'References external resource in CSS url()' };
  }

  if (/@import\b/i.test(withoutXmlns)) {
    return { safe: false, blockedReason: 'Contains external CSS @import' };
  }

  // Extract width/height or viewBox for safe rasterization sizing
  const svgTagMatch = trimmed.match(/<svg\b([^>]*)>/i);
  const attrs = svgTagMatch ? svgTagMatch[1] : '';

  const widthMatch = attrs.match(/\bwidth\s*=\s*["']\s*([0-9.]+)(?:px)?\s*["']/i);
  const heightMatch = attrs.match(/\bheight\s*=\s*["']\s*([0-9.]+)(?:px)?\s*["']/i);
  const viewBoxMatch = attrs.match(
    /\bviewBox\s*=\s*["']\s*[-0-9.]+\s+[-0-9.]+\s+([0-9.]+)\s+([0-9.]+)\s*["']/i
  );

  let width = widthMatch ? Math.round(Number(widthMatch[1])) : undefined;
  let height = heightMatch ? Math.round(Number(heightMatch[1])) : undefined;

  if ((!width || !height) && viewBoxMatch) {
    width = width || Math.round(Number(viewBoxMatch[1]));
    height = height || Math.round(Number(viewBoxMatch[2]));
  }

  width = Math.max(16, Math.min(4096, width || 800));
  height = Math.max(16, Math.min(4096, height || 600));

  // Ensure xmlns exists on root <svg> so standalone Blob rasterization renders reliably
  let sanitized = trimmed;
  if (!/xmlns\s*=\s*["']http:\/\/www\.w3\.org\/2000\/svg["']/i.test(attrs)) {
    sanitized = sanitized.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }

  return {
    safe: true,
    sanitizedSvg: sanitized,
    width,
    height,
  };
}

/**
 * Consistent decimal KB/MB formatting across the entire application (1 KB = 1,000 bytes).
 */
export function formatBytesDecimal(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1000) return `${Math.round(bytes)} B`;
  if (bytes < 1_000_000) {
    const kb = bytes / 1000;
    return `${kb >= 100 ? kb.toFixed(0) : kb.toFixed(1)} KB`;
  }
  const mb = bytes / 1_000_000;
  return `${mb.toFixed(2)} MB`;
}

export function extensionForOutputFormat(format: OutputFormat): string {
  switch (format) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/avif':
      return 'avif';
    case 'image/bmp':
      return 'bmp';
  }
}

export function expectedInputFormatForOutput(format: OutputFormat): ImageInputFormat {
  switch (format) {
    case 'image/jpeg':
      return 'jpeg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/avif':
      return 'avif';
    case 'image/bmp':
      return 'bmp';
  }
}

export function sanitizeBaseName(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^.]+$/, '');
  const clean = withoutExt
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return clean || 'image';
}

export function resolveUniqueBatchFilename(
  originalName: string,
  extension: string,
  usedNames: Set<string>
): string {
  const base = sanitizeBaseName(originalName);
  const ext = extension.replace(/^\./, '').toLowerCase();
  let candidate = `${base}.${ext}`;
  let counter = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    candidate = `${base}-${counter}.${ext}`;
    counter += 1;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

/**
 * Pure local 24-bit uncompressed BMP encoder producing genuine "BM" binary output.
 */
export function encodeBmpFromRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  matteRgb: [number, number, number] = [255, 255, 255]
): Uint8Array {
  const rowStride = Math.ceil((width * 3) / 4) * 4;
  const pixelDataSize = rowStride * height;
  const fileSize = 54 + pixelDataSize;
  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);
  const out = new Uint8Array(buffer);

  // BITMAPFILEHEADER (14 bytes)
  out[0] = 0x42; // 'B'
  out[1] = 0x4d; // 'M'
  view.setUint32(2, fileSize, true);
  view.setUint32(6, 0, true);
  view.setUint32(10, 54, true);

  // BITMAPINFOHEADER (40 bytes)
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true); // bottom-up DIB
  view.setUint16(26, 1, true); // planes
  view.setUint16(28, 24, true); // 24-bit BGR
  view.setUint32(30, 0, true); // BI_RGB
  view.setUint32(34, pixelDataSize, true);
  view.setInt32(38, 2835, true); // ~72 DPI
  view.setInt32(42, 2835, true);
  view.setUint32(46, 0, true);
  view.setUint32(50, 0, true);

  const [mr, mg, mb] = matteRgb;
  for (let y = 0; y < height; y++) {
    const srcRow = height - 1 - y;
    const dstRowOffset = 54 + y * rowStride;
    for (let x = 0; x < width; x++) {
      const si = (srcRow * width + x) * 4;
      const a = rgba[si + 3] / 255;
      const r = Math.round(rgba[si] * a + mr * (1 - a));
      const g = Math.round(rgba[si + 1] * a + mg * (1 - a));
      const b = Math.round(rgba[si + 2] * a + mb * (1 - a));
      const di = dstRowOffset + x * 3;
      out[di] = b;
      out[di + 1] = g;
      out[di + 2] = r;
    }
  }

  return out;
}

export function hexToRgb(hex: string): [number, number, number] {
  const cleaned = hex.replace('#', '').trim();
  if (cleaned.length === 3) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    return [Number.isNaN(r) ? 255 : r, Number.isNaN(g) ? 255 : g, Number.isNaN(b) ? 255 : b];
  }
  if (cleaned.length === 6) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    return [Number.isNaN(r) ? 255 : r, Number.isNaN(g) ? 255 : g, Number.isNaN(b) ? 255 : b];
  }
  return [255, 255, 255];
}
