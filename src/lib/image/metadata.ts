import exifr from 'exifr';
import { detectSignature } from './signatures';

export interface MetadataEntry {
  group: 'Camera & EXIF' | 'GPS Location' | 'File & Container' | 'Software & Text';
  key: string;
  value: string;
}

export interface MetadataReport {
  entries: MetadataEntry[];
  hasGps: boolean;
  hasCameraExif: boolean;
  orientation: number;
  uninspectedNotes: string[];
}

export interface MetadataRemovalVerification {
  beforeCount: number;
  afterCount: number;
  removedFields: MetadataEntry[];
  remainingFields: MetadataEntry[];
  uninspectedNotes: string[];
  verifiedClean: boolean;
}

function formatTagValue(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'number') {
    return Number.isInteger(val) ? String(val) : val.toFixed(6).replace(/\.?0+$/, '');
  }
  if (Array.isArray(val)) {
    return val
      .slice(0, 8)
      .map((item) => formatTagValue(item))
      .join(', ');
  }
  if (val instanceof Uint8Array) {
    return `[binary ${val.byteLength} bytes]`;
  }
  if (typeof val === 'object') {
    try {
      return JSON.stringify(val).slice(0, 180);
    } catch {
      return '[object]';
    }
  }
  return String(val).slice(0, 220);
}

function scanPngTextChunks(bytes: Uint8Array): MetadataEntry[] {
  const entries: MetadataEntry[] = [];
  if (bytes.length < 33 || bytes[0] !== 0x89 || bytes[1] !== 0x50) return entries;
  let pos = 8;
  const decoder = new TextDecoder('latin1');
  while (pos + 12 <= bytes.length) {
    const len =
      ((bytes[pos] << 24) >>> 0) +
      (bytes[pos + 1] << 16) +
      (bytes[pos + 2] << 8) +
      bytes[pos + 3];
    const type = decoder.decode(bytes.subarray(pos + 4, pos + 8));
    if (pos + 12 + len > bytes.length) break;
    if (type === 'tEXt' || type === 'iTXt') {
      const payload = decoder.decode(bytes.subarray(pos + 8, pos + 8 + Math.min(len, 512)));
      const nul = payload.indexOf('\0');
      if (nul > 0) {
        const key = payload.slice(0, nul);
        const val = payload.slice(nul + 1).replace(/\0+/g, ' ').trim();
        if (val) {
          entries.push({
            group: 'Software & Text',
            key: `PNG:${key}`,
            value: val.slice(0, 180),
          });
        }
      }
    } else if (type === 'eXIf') {
      entries.push({
        group: 'Camera & EXIF',
        key: 'PNG:eXIf',
        value: `Embedded EXIF block (${len} bytes)`,
      });
    }
    pos += 12 + len;
    if (type === 'IEND') break;
  }
  return entries;
}

function scanJpegCommentsAndSegments(bytes: Uint8Array): {
  entries: MetadataEntry[];
  uninspected: string[];
} {
  const entries: MetadataEntry[] = [];
  const uninspected: string[] = [];
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return { entries, uninspected };
  }
  let pos = 2;
  const decoder = new TextDecoder('utf-8', { fatal: false });

  while (pos + 4 <= bytes.length) {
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
    const data = bytes.subarray(pos + 2, pos + len);

    if (marker === 0xfe) {
      const text = decoder.decode(data).trim();
      if (text) {
        entries.push({
          group: 'Software & Text',
          key: 'JPEG:Comment',
          value: text.slice(0, 200),
        });
      }
    } else if (marker === 0xed) {
      entries.push({
        group: 'Software & Text',
        key: 'JPEG:APP13/IPTC',
        value: `Embedded Photoshop/IPTC segment (${data.byteLength} bytes)`,
      });
    } else if (marker === 0xe2 && data.byteLength > 12) {
      const sig = decoder.decode(data.subarray(0, 11));
      if (sig === 'ICC_PROFILE') {
        uninspected.push('ICC color profile segment detected (color space metadata)');
      }
    }
    pos += len;
  }
  return { entries, uninspected };
}

export async function inspectMetadataFromBytes(bytes: Uint8Array): Promise<MetadataReport> {
  const sig = detectSignature(bytes);
  const entries: MetadataEntry[] = [];
  const uninspectedNotes: string[] = [];
  let hasGps = false;
  let hasCameraExif = false;
  let orientation = 1;

  // Binary container metadata scan
  if (sig.format === 'png') {
    entries.push(...scanPngTextChunks(bytes));
  } else if (sig.format === 'jpeg') {
    const jpegScan = scanJpegCommentsAndSegments(bytes);
    entries.push(...jpegScan.entries);
    uninspectedNotes.push(...jpegScan.uninspected);
  } else if (sig.format === 'bmp' || sig.format === 'gif') {
    uninspectedNotes.push(
      `${sig.format.toUpperCase()} containers do not carry standard EXIF/GPS blocks; basic header fields inspected.`
    );
  }

  // Parse EXIF / GPS / XMP / IPTC via exifr
  if (['jpeg', 'png', 'webp', 'heic', 'avif'].includes(sig.format)) {
    try {
      const parsed = await exifr.parse(bytes, {
        tiff: true,
        exif: true,
        gps: true,
        iptc: true,
        xmp: true,
        jfif: false,
        translateKeys: true,
        translateValues: true,
      });

      if (parsed && typeof parsed === 'object') {
        const seen = new Set<string>();
        for (const [key, rawVal] of Object.entries(parsed)) {
          if (rawVal === undefined || rawVal === null) continue;
          if (key === 'MakerNote' || key === 'UserComment') {
            uninspectedNotes.push(`Proprietary ${key} block detected (vendor-specific binary payload)`);
            continue;
          }
          if (key === 'Orientation') {
            const num = typeof rawVal === 'number' ? rawVal : parseOrientationString(String(rawVal));
            if (num >= 1 && num <= 8) orientation = num;
          }
          const formatted = formatTagValue(rawVal);
          if (!formatted || seen.has(key)) continue;
          seen.add(key);

          const lowerKey = key.toLowerCase();
          if (
            lowerKey.includes('gps') ||
            lowerKey === 'latitude' ||
            lowerKey === 'longitude'
          ) {
            hasGps = true;
            entries.push({ group: 'GPS Location', key, value: formatted });
          } else if (
            [
              'make',
              'model',
              'lensmodel',
              'exposuretime',
              'fnumber',
              'iso',
              'focallength',
              'datetimeoriginal',
              'createdate',
              'modifydate',
              'orientation',
              'flash',
              'serialnumber',
            ].some((k) => lowerKey.includes(k))
          ) {
            hasCameraExif = true;
            entries.push({ group: 'Camera & EXIF', key, value: formatted });
          } else if (
            ['software', 'artist', 'copyright', 'creator', 'description', 'imagedescription'].some(
              (k) => lowerKey.includes(k)
            )
          ) {
            entries.push({ group: 'Software & Text', key, value: formatted });
          } else {
            entries.push({ group: 'File & Container', key, value: formatted });
          }
        }
      }
    } catch {
      uninspectedNotes.push('Extended EXIF/XMP segments could not be fully parsed for this container.');
    }
  }

  return {
    entries,
    hasGps,
    hasCameraExif,
    orientation,
    uninspectedNotes,
  };
}

function parseOrientationString(val: string): number {
  const v = val.toLowerCase();
  if (v.includes('90 cw')) return 6;
  if (v.includes('270 cw') || v.includes('90 ccw')) return 8;
  if (v.includes('180')) return 3;
  if (v.includes('flip horizontal')) return 2;
  const parsed = Number.parseInt(val, 10);
  return Number.isFinite(parsed) ? parsed : 1;
}

export async function readExifOrientation(bytes: Uint8Array): Promise<number> {
  try {
    const orient = await exifr.orientation(bytes);
    if (typeof orient === 'number' && orient >= 1 && orient <= 8) {
      return orient;
    }
  } catch {
    // ignore
  }
  return 1;
}

export function compareMetadataRemoval(
  before: MetadataReport,
  after: MetadataReport
): MetadataRemovalVerification {
  const afterKeys = new Set(after.entries.map((e) => `${e.group}:${e.key}`));
  const removedFields = before.entries.filter(
    (entry) => !afterKeys.has(`${entry.group}:${entry.key}`)
  );

  const notes = Array.from(new Set([...before.uninspectedNotes, ...after.uninspectedNotes]));
  const verifiedClean = !after.hasGps && !after.hasCameraExif && after.entries.length === 0;

  return {
    beforeCount: before.entries.length,
    afterCount: after.entries.length,
    removedFields,
    remainingFields: after.entries,
    uninspectedNotes: notes,
    verifiedClean,
  };
}
