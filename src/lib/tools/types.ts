import type { Locale } from '@/lib/i18n/types';

export type ToolCategory =
  | 'convert'
  | 'compress'
  | 'dimensions'
  | 'edit'
  | 'batch';

export type OutputFormat = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif' | 'image/bmp';

export type ImageInputFormat =
  | 'jpeg'
  | 'png'
  | 'webp'
  | 'avif'
  | 'heic'
  | 'bmp'
  | 'gif'
  | 'svg';

export type WorkspaceKind =
  | 'convert'
  | 'compress'
  | 'target-size'
  | 'resize'
  | 'crop'
  | 'rotate-flip'
  | 'expand-canvas'
  | 'adjust'
  | 'watermark-text'
  | 'watermark-image'
  | 'rounded-corners'
  | 'color-picker'
  | 'palette'
  | 'metadata-inspect'
  | 'metadata-remove'
  | 'batch'
  | 'photo-editor';

export type ResizeMode = 'exact' | 'percentage' | 'fit' | 'fill' | 'pad';

export type AcceptanceFixtureId =
  | 'exif-rotated-jpeg'
  | 'transparent-png'
  | 'genuine-heic'
  | 'sample-avif'
  | 'animated-gif'
  | 'sample-bmp'
  | 'safe-svg'
  | 'gps-camera-jpeg'
  | 'small-jpeg'
  | 'large-photo-jpeg'
  | 'portrait-jpeg'
  | 'batch-mixed';

export interface LocalizedText {
  en: string;
  es: string;
}

export interface ToolDefaults {
  outputFormat?: OutputFormat;
  lockOutputFormat?: boolean;
  quality?: number;
  pngColors?: number; // 0 = lossless, 16..256 = quantized palette
  targetSizeKB?: number;
  resizeMode?: ResizeMode;
  width?: number;
  height?: number;
  percentage?: number;
  allowUpscale?: boolean;
  aspectRatio?: number | null; // null = freeform
  backgroundColor?: string;
  transparentBackground?: boolean;
  rotateDegrees?: number;
  flipH?: boolean;
  flipV?: boolean;
  padTop?: number;
  padRight?: number;
  padBottom?: number;
  padLeft?: number;
  brightness?: number;
  contrast?: number;
  saturation?: number;
  grayscale?: number;
  sepia?: number;
  blur?: number;
  sharpen?: number;
  cornerRadius?: number;
  batchAction?: 'convert' | 'compress' | 'resize';
}

export interface ToolDefinition {
  slug: string;
  category: ToolCategory;
  workspace: WorkspaceKind;
  name: LocalizedText;
  shortName: LocalizedText;
  description: LocalizedText;
  instructions: LocalizedText;
  example: LocalizedText;
  limitations: LocalizedText;
  acceptedInputs: ImageInputFormat[];
  acceptAttr: string;
  outputLabel: string;
  defaults: ToolDefaults;
  searchAliases: string[];
  acceptanceFixture: AcceptanceFixtureId;
  featured?: boolean;
  indexable: boolean;
}

export interface LocalizedToolView {
  slug: string;
  category: ToolCategory;
  workspace: WorkspaceKind;
  name: string;
  shortName: string;
  description: string;
  instructions: string;
  example: string;
  limitations: string;
  acceptedInputs: ImageInputFormat[];
  acceptAttr: string;
  outputLabel: string;
  defaults: ToolDefaults;
  searchAliases: string[];
  acceptanceFixture: AcceptanceFixtureId;
  featured: boolean;
  indexable: boolean;
  locale: Locale;
}
