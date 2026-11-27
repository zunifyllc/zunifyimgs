'use client';

import UPNG from 'upng-js';

interface LibheifImageHandle {
  get_width(): number;
  get_height(): number;
  display(imageData: ImageData, callback: (displayData: ImageData | null) => void): void;
  free?: () => void;
}

interface LibheifModule {
  HeifDecoder: new () => {
    decode(data: Uint8Array): LibheifImageHandle[];
  };
}

interface AvifEncModule {
  encode(
    data: Uint8Array,
    width: number,
    height: number,
    options: Record<string, unknown>
  ): Uint8Array | null;
}

interface AvifDecModule {
  decode(data: Uint8Array, bitDepth: number): ImageData | null;
}

let libheifPromise: Promise<LibheifModule> | null = null;
let avifEncPromise: Promise<AvifEncModule> | null = null;
let avifDecPromise: Promise<AvifDecModule> | null = null;

function loadClassicScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-local-codec="${src}"]`);
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.dataset.localCodec = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load local codec script: ${src}`));
    document.head.appendChild(script);
  });
}

async function getLibheif(): Promise<LibheifModule> {
  if (!libheifPromise) {
    libheifPromise = (async () => {
      await loadClassicScript('/wasm/libheif.js');
      const factory = (window as unknown as { libheif?: (opts?: Record<string, unknown>) => LibheifModule | Promise<LibheifModule> }).libheif;
      if (typeof factory !== 'function') {
        throw new Error('Local libheif WASM decoder factory was not found.');
      }
      const wasmResp = await fetch('/wasm/libheif.wasm');
      if (!wasmResp.ok) {
        throw new Error(`Failed to fetch /wasm/libheif.wasm (HTTP ${wasmResp.status})`);
      }
      const wasmBinary = await wasmResp.arrayBuffer();
      const mod = await factory({
        wasmBinary,
        locateFile: (file: string) => `/wasm/${file}`,
      });
      return mod;
    })();
  }
  return libheifPromise;
}

export interface HeicDecodeResult {
  imageData: ImageData;
  width: number;
  height: number;
  frameCount: number;
  frameIndex: number;
}

export async function decodeHeicLocally(
  bytes: Uint8Array,
  requestedFrameIndex = 0
): Promise<HeicDecodeResult> {
  const libheif = await getLibheif();
  const decoder = new libheif.HeifDecoder();
  const handles = decoder.decode(bytes);
  if (!handles || handles.length === 0) {
    throw new Error('No decodable HEIC image frames were found in this file.');
  }

  const safeIndex = Math.max(0, Math.min(handles.length - 1, requestedFrameIndex));
  const target = handles[safeIndex];
  const width = target.get_width();
  const height = target.get_height();

  if (width <= 0 || height <= 0) {
    throw new Error('Decoded HEIC image reported invalid dimensions.');
  }

  const imageData = new ImageData(width, height);
  const rendered = await new Promise<ImageData>((resolve, reject) => {
    target.display(imageData, (displayData) => {
      if (!displayData) {
        reject(new Error('libheif could not render HEIC pixel data.'));
        return;
      }
      resolve(displayData);
    });
  });

  // Free native WASM handles
  for (const h of handles) {
    try {
      h.free?.();
    } catch {
      // ignore cleanup error
    }
  }

  return {
    imageData: rendered,
    width,
    height,
    frameCount: handles.length,
    frameIndex: safeIndex,
  };
}

async function importLocalEsm<T>(path: string): Promise<T> {
  const url = `${window.location.origin}${path}`;
  // webpackIgnore prevents Next.js bundler from pulling 3.5MB WASM glue into app chunks
  return (await import(/* webpackIgnore: true */ url)) as T;
}

async function getAvifEncoder(): Promise<AvifEncModule> {
  if (!avifEncPromise) {
    avifEncPromise = (async () => {
      const mod = await importLocalEsm<{
        default: (opts: Record<string, unknown>) => Promise<AvifEncModule>;
      }>('/wasm/avif_enc.js');
      const wasmResp = await fetch('/wasm/avif_enc.wasm');
      if (!wasmResp.ok) {
        throw new Error(`Failed to fetch /wasm/avif_enc.wasm (HTTP ${wasmResp.status})`);
      }
      const wasmBinary = await wasmResp.arrayBuffer();
      return await mod.default({
        wasmBinary,
        locateFile: (file: string) => `/wasm/${file}`,
      });
    })();
  }
  return avifEncPromise;
}

async function getAvifDecoder(): Promise<AvifDecModule> {
  if (!avifDecPromise) {
    avifDecPromise = (async () => {
      const mod = await importLocalEsm<{
        default: (opts: Record<string, unknown>) => Promise<AvifDecModule>;
      }>('/wasm/avif_dec.js');
      const wasmResp = await fetch('/wasm/avif_dec.wasm');
      if (!wasmResp.ok) {
        throw new Error(`Failed to fetch /wasm/avif_dec.wasm (HTTP ${wasmResp.status})`);
      }
      const wasmBinary = await wasmResp.arrayBuffer();
      return await mod.default({
        wasmBinary,
        locateFile: (file: string) => `/wasm/${file}`,
      });
    })();
  }
  return avifDecPromise;
}

export async function encodeAvifLocally(
  imageData: ImageData,
  quality: number
): Promise<Blob> {
  const enc = await getAvifEncoder();
  const clampedQuality = Math.max(10, Math.min(100, Math.round(quality)));
  const encoded = enc.encode(
    new Uint8Array(imageData.data.buffer, imageData.data.byteOffset, imageData.data.byteLength),
    imageData.width,
    imageData.height,
    {
      quality: clampedQuality,
      qualityAlpha: -1,
      denoiseLevel: 0,
      tileColsLog2: 0,
      tileRowsLog2: 0,
      speed: 8,
      subsample: 1,
      chromaDeltaQ: false,
      sharpness: 0,
      tune: 0,
      enableSharpYUV: false,
      bitDepth: 8,
      lossless: false,
    }
  );
  if (!encoded || encoded.byteLength < 16) {
    throw new Error('Local AVIF encoder failed to produce valid AVIF bytes.');
  }
  const copy = new Uint8Array(encoded.byteLength);
  copy.set(encoded);
  return new Blob([copy.buffer], { type: 'image/avif' });
}

export async function decodeAvifLocally(bytes: Uint8Array): Promise<ImageData> {
  const dec = await getAvifDecoder();
  const result = dec.decode(bytes, 8);
  if (!result || result.width <= 0 || result.height <= 0) {
    throw new Error('Local AVIF decoder could not decode this AVIF file.');
  }
  return result;
}

/**
 * Encodes PNG using upng-js:
 * - colors = 0 -> lossless full 32-bit PNG
 * - colors = 16..256 -> real quantized indexed PNG that measurably reduces bytes while preserving alpha
 */
export function encodePngLocally(imageData: ImageData, colors: number): Blob {
  const copy = new Uint8Array(imageData.data.length);
  copy.set(imageData.data);
  const cnum = colors > 0 ? Math.max(2, Math.min(256, Math.round(colors))) : 0;
  const arrayBuffer = UPNG.encode([copy.buffer], imageData.width, imageData.height, cnum);
  return new Blob([arrayBuffer], { type: 'image/png' });
}
