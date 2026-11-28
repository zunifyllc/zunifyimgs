import { MAX_PIXELS } from './signatures';

export interface HeifHandleLike<TImageData = ImageData> {
  get_width(): number;
  get_height(): number;
  display(imageData: TImageData, callback: (displayData: TImageData | null) => void): void;
  free?: () => void;
}

export class HeicGuardError extends Error {
  code: 'PIXEL_LIMIT' | 'CORRUPT' | 'CANCELLED';
  details?: Record<string, string | number>;

  constructor(
    code: HeicGuardError['code'],
    message: string,
    details?: Record<string, string | number>
  ) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

export interface DecodeHeicHandlesOptions<TImageData = ImageData> {
  requestedFrameIndex?: number;
  maxPixels?: number;
  signal?: AbortSignal;
  allocateImageData: (width: number, height: number) => TImageData;
}

export interface DecodeHeicHandlesResult<TImageData = ImageData> {
  imageData: TImageData;
  width: number;
  height: number;
  frameCount: number;
  frameIndex: number;
}

/**
 * Pure, testable HEIC decode guard:
 * - Reads frame dimensions BEFORE allocating any RGBA pixel buffer.
 * - Rejects images exceeding maxPixels (default 48 MP) without allocating ImageData.
 * - Honors AbortSignal before allocation and before resolving.
 * - Always frees every native libheif handle in `finally`, even on rejection/error/cancellation.
 */
export async function decodeHeicWithHandles<TImageData = ImageData>(
  handles: HeifHandleLike<TImageData>[] | null | undefined,
  options: DecodeHeicHandlesOptions<TImageData>
): Promise<DecodeHeicHandlesResult<TImageData>> {
  const maxPixels = options.maxPixels ?? MAX_PIXELS;

  try {
    if (options.signal?.aborted) {
      throw new HeicGuardError('CANCELLED', 'HEIC decoding was cancelled.');
    }

    if (!handles || handles.length === 0) {
      throw new HeicGuardError('CORRUPT', 'No decodable HEIC image frames were found in this file.');
    }

    const requested = options.requestedFrameIndex ?? 0;
    const safeIndex = Math.max(0, Math.min(handles.length - 1, Math.floor(requested)));
    const target = handles[safeIndex];
    const width = target.get_width();
    const height = target.get_height();

    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      throw new HeicGuardError('CORRUPT', 'Decoded HEIC image reported invalid dimensions.');
    }

    if (width * height > maxPixels) {
      throw new HeicGuardError('PIXEL_LIMIT', 'HEIC image exceeds 48 megapixel local limit.', {
        w: width,
        h: height,
      });
    }

    if (options.signal?.aborted) {
      throw new HeicGuardError('CANCELLED', 'HEIC decoding was cancelled.');
    }

    const imageData = options.allocateImageData(width, height);
    const rendered = await new Promise<TImageData>((resolve, reject) => {
      try {
        target.display(imageData, (displayData) => {
          if (options.signal?.aborted) {
            reject(new HeicGuardError('CANCELLED', 'HEIC decoding was cancelled.'));
            return;
          }
          if (!displayData) {
            reject(new HeicGuardError('CORRUPT', 'libheif could not render HEIC pixel data.'));
            return;
          }
          resolve(displayData);
        });
      } catch (err) {
        reject(
          err instanceof HeicGuardError
            ? err
            : new HeicGuardError(
                'CORRUPT',
                err instanceof Error ? err.message : 'libheif failed while rendering HEIC pixels.'
              )
        );
      }
    });

    if (options.signal?.aborted) {
      throw new HeicGuardError('CANCELLED', 'HEIC decoding was cancelled.');
    }

    return {
      imageData: rendered,
      width,
      height,
      frameCount: handles.length,
      frameIndex: safeIndex,
    };
  } finally {
    if (handles) {
      for (const h of handles) {
        try {
          h?.free?.();
        } catch {
          // ignore native cleanup errors
        }
      }
    }
  }
}
