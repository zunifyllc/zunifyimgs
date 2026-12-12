export type OnclickaBannerFormatKey =
  | '900x250'
  | '728x90'
  | '300x250'
  | '300x100'
  | '300x600'
  | '160x600';

export type AdDisplayFormatKey = OnclickaBannerFormatKey;

export type AdPlacementKind =
  | 'wide-horizontal'
  | 'leaderboard'
  | 'in-content'
  | 'compact'
  | 'sidebar-wide'
  | 'sidebar-narrow';

export interface OnclickaBannerUnitConfig {
  id: OnclickaBannerFormatKey;
  bannerId: string;
  label: string;
  width: number;
  height: number;
}

export interface OnclickaPublisherConfig {
  providerName: 'Onclicka';
  publisherId: string;
  adManagerScriptUrl: string;
  sliderSpotId: string;
  sliderVastUrl: string;
  /**
   * Verified directly against https://na.nawpush.com/tags/475780:
   * Publisher tag 475780 includes spot 6156711 (in_stream_ad / slider) and
   * automatically loads Onclicka's official in-stream slider & VAST player bundles
   * when adManager.js initializes on public pages.
   */
  sliderManagedByAdManager: true;
}

export const ONCLICKA_PUBLISHER: OnclickaPublisherConfig = {
  providerName: 'Onclicka',
  publisherId: '475780',
  adManagerScriptUrl: 'https://js.wpadmngr.com/static/adManager.js',
  sliderSpotId: '6156711',
  sliderVastUrl: 'https://bid.onclckstr.com/vast?spot_id=6156711',
  sliderManagedByAdManager: true,
};

export const ONCLICKA_BANNER_UNITS: Record<OnclickaBannerFormatKey, OnclickaBannerUnitConfig> = {
  '300x250': {
    id: '300x250',
    bannerId: '6156702',
    label: 'Rectangle 300x250',
    width: 300,
    height: 250,
  },
  '300x100': {
    id: '300x100',
    bannerId: '6156703',
    label: 'Compact Banner 300x100',
    width: 300,
    height: 100,
  },
  '728x90': {
    id: '728x90',
    bannerId: '6156706',
    label: 'Leaderboard 728x90',
    width: 728,
    height: 90,
  },
  '300x600': {
    id: '300x600',
    bannerId: '6156707',
    label: 'Wide Sidebar 300x600',
    width: 300,
    height: 600,
  },
  '160x600': {
    id: '160x600',
    bannerId: '6156708',
    label: 'Narrow Sidebar 160x600',
    width: 160,
    height: 600,
  },
  '900x250': {
    id: '900x250',
    bannerId: '6156709',
    label: 'Wide Banner 900x250',
    width: 900,
    height: 250,
  },
};

export const ALLOWED_DISPLAY_FORMATS: readonly OnclickaBannerFormatKey[] = [
  '900x250',
  '728x90',
  '300x250',
  '300x100',
  '300x600',
  '160x600',
] as const;

export function isAllowedDisplayFormat(value: string | null): value is OnclickaBannerFormatKey {
  return value !== null && (ALLOWED_DISPLAY_FORMATS as readonly string[]).includes(value);
}

/**
 * Returns the ordered candidate formats that genuinely fit the slot's measured
 * available width (never returning a unit wider than availableWidth, preventing
 * creative cropping and horizontal overflow at 320px and all wider viewports).
 */
export function getCandidateFormatsForWidth(
  placement: AdPlacementKind,
  availableWidth: number
): OnclickaBannerFormatKey[] {
  if (!Number.isFinite(availableWidth) || availableWidth <= 0) {
    return [];
  }

  const candidates: OnclickaBannerFormatKey[] = [];
  const pushIfFits = (fmt: OnclickaBannerFormatKey) => {
    if (availableWidth >= ONCLICKA_BANNER_UNITS[fmt].width) {
      candidates.push(fmt);
    }
  };

  switch (placement) {
    case 'wide-horizontal':
      pushIfFits('900x250');
      pushIfFits('728x90');
      pushIfFits('300x100');
      break;
    case 'leaderboard':
      pushIfFits('728x90');
      pushIfFits('300x100');
      break;
    case 'in-content':
      pushIfFits('300x250');
      break;
    case 'compact':
      pushIfFits('300x100');
      break;
    case 'sidebar-wide':
      pushIfFits('300x600');
      pushIfFits('160x600');
      break;
    case 'sidebar-narrow':
      pushIfFits('160x600');
      break;
    default:
      break;
  }

  return candidates;
}

/**
 * Picks ONE fitting Onclicka format for the measured container width, optionally
 * skipping formats already claimed by an earlier direct-DOM slot in the same document
 * (because Onclicka's banner-admanager queries each banner spot once via querySelector).
 */
export function selectAdFormatForWidth(
  placement: AdPlacementKind,
  availableWidth: number,
  excludedFormats?: ReadonlySet<OnclickaBannerFormatKey>
): OnclickaBannerFormatKey | null {
  const candidates = getCandidateFormatsForWidth(placement, availableWidth);
  for (const fmt of candidates) {
    if (!excludedFormats || !excludedFormats.has(fmt)) {
      return fmt;
    }
  }
  return null;
}

export function getDisplayFormatDimensions(format: OnclickaBannerFormatKey): {
  width: number;
  height: number;
} {
  const unit = ONCLICKA_BANNER_UNITS[format];
  return { width: unit.width, height: unit.height };
}

/**
 * Generates minimal, strictly allowlisted HTML for /ad-frame?unit=<format>.
 * Used exclusively for isolated display placements on tool, editor, auth,
 * dashboard, project, and media library pages so zero publisher scripts enter
 * the sensitive parent document.
 *
 * Mounts both `data-banner-id` (owner dashboard specification) and
 * `data-clickadilla-banner` (live attribute queried by Onclicka's
 * banner-admanager/build.js for publisher 475780) before loading adManager.js.
 */
export function buildIsolatedAdFrameHtml(
  format: OnclickaBannerFormatKey,
  options?: { testMode?: boolean }
): string {
  const unit = ONCLICKA_BANNER_UNITS[format];
  const testMode = Boolean(options?.testMode);

  if (testMode) {
    return [
      '<!doctype html>',
      '<html lang="en">',
      '<head>',
      '<meta charset="utf-8">',
      '<meta name="referrer" content="origin">',
      '<meta name="viewport" content="width=device-width,initial-scale=1">',
      '<style>',
      'html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:transparent;display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,sans-serif;}',
      '.test-ad{box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;border:1px dashed #94a3b8;background:#f8fafc;color:#334155;font-size:12px;text-align:center;}',
      '</style>',
      '</head>',
      '<body>',
      `<div class="test-ad" data-banner-id="${unit.bannerId}" data-clickadilla-banner="${unit.bannerId}" data-onclicka-test-ad="true" style="width:${unit.width}px;height:${unit.height}px;">`,
      `<strong>Onclicka Test Slot ${unit.width}x${unit.height}</strong>`,
      `<span>ID ${unit.bannerId} (isolated)</span>`,
      '</div>',
      '</body>',
      '</html>',
    ].join('\n');
  }

  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="referrer" content="origin">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<style>html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:transparent;display:flex;align-items:center;justify-content:center;}</style>',
    '</head>',
    '<body>',
    `<div data-banner-id="${unit.bannerId}" data-clickadilla-banner="${unit.bannerId}" style="width:${unit.width}px;height:${unit.height}px;overflow:hidden;"></div>`,
    `<script async referrerpolicy="origin" src="${ONCLICKA_PUBLISHER.adManagerScriptUrl}" data-admpid="${ONCLICKA_PUBLISHER.publisherId}"></script>`,
    '</body>',
    '</html>',
  ].join('\n');
}
