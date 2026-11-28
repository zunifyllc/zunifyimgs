export type AdBannerFormatKey =
  | '728x90'
  | '468x60'
  | '320x50'
  | '300x250'
  | '160x300'
  | '160x600';

export type AdDisplayFormatKey = AdBannerFormatKey | 'native';

export type AdPlacementKind =
  | 'horizontal'
  | 'in-content'
  | 'sidebar-tall'
  | 'sidebar-short'
  | 'native';

export interface AdBannerUnitConfig {
  id: AdBannerFormatKey;
  unitNumber: number;
  label: string;
  key: string;
  format: 'iframe';
  width: number;
  height: number;
  params: Record<string, never>;
  src: string;
  dataCfasync: 'false';
}

export interface AdNativeUnitConfig {
  id: 'native';
  unitNumber: 8;
  label: string;
  key: string;
  containerId: string;
  src: string;
  async: true;
  fetchPriority: 'high';
  dataCfasync: 'false';
}

export interface AdStandaloneUnitConfig {
  id: 'standalone-1' | 'standalone-9';
  unitNumber: 1 | 9;
  label: string;
  src: string;
  dataCfasync: 'false';
}

export const ADSTERRA_BANNER_UNITS: Record<AdBannerFormatKey, AdBannerUnitConfig> = {
  '728x90': {
    id: '728x90',
    unitNumber: 2,
    label: 'Banner 728x90',
    key: '0584492c4d5d0745426711554f7bac00',
    format: 'iframe',
    width: 728,
    height: 90,
    params: {},
    src: 'https://bicea.org/22/0584492c4d5d0745426711554f7bac00',
    dataCfasync: 'false',
  },
  '320x50': {
    id: '320x50',
    unitNumber: 3,
    label: 'Banner 320x50',
    key: '052f61dfedb74a629c14b29aa4935a73',
    format: 'iframe',
    width: 320,
    height: 50,
    params: {},
    src: 'https://bicea.org/22/052f61dfedb74a629c14b29aa4935a73',
    dataCfasync: 'false',
  },
  '300x250': {
    id: '300x250',
    unitNumber: 4,
    label: 'Rectangle 300x250',
    key: '74fcf3922b132719cfe0afd5c37a1739',
    format: 'iframe',
    width: 300,
    height: 250,
    params: {},
    src: 'https://bicea.org/22/74fcf3922b132719cfe0afd5c37a1739',
    dataCfasync: 'false',
  },
  '468x60': {
    id: '468x60',
    unitNumber: 5,
    label: 'Banner 468x60',
    key: 'adcba2ffa257c6a57adcb532e7ab9f5f',
    format: 'iframe',
    width: 468,
    height: 60,
    params: {},
    src: 'https://bicea.org/22/adcba2ffa257c6a57adcb532e7ab9f5f',
    dataCfasync: 'false',
  },
  '160x300': {
    id: '160x300',
    unitNumber: 6,
    label: 'Sidebar 160x300',
    key: '37e922a90beba6bfb8aca594e3ec028f',
    format: 'iframe',
    width: 160,
    height: 300,
    params: {},
    src: 'https://bicea.org/22/37e922a90beba6bfb8aca594e3ec028f',
    dataCfasync: 'false',
  },
  '160x600': {
    id: '160x600',
    unitNumber: 7,
    label: 'Sidebar 160x600',
    key: 'ade0c2c44fc9e9659bc2b41b7cc10219',
    format: 'iframe',
    width: 160,
    height: 600,
    params: {},
    src: 'https://bicea.org/22/ade0c2c44fc9e9659bc2b41b7cc10219',
    dataCfasync: 'false',
  },
};

export const ADSTERRA_NATIVE_UNIT: AdNativeUnitConfig = {
  id: 'native',
  unitNumber: 8,
  label: 'Native Banner',
  key: '6f99048a51a298f59303eda1d029eace',
  containerId: 'container-6f99048a51a298f59303eda1d029eace',
  src: 'https://bicea.org/21/6f99048a51a298f59303eda1d029eace',
  async: true,
  fetchPriority: 'high',
  dataCfasync: 'false',
};

export const ADSTERRA_STANDALONE_UNITS: readonly AdStandaloneUnitConfig[] = [
  {
    id: 'standalone-1',
    unitNumber: 1,
    label: 'Standalone unit 1',
    src: 'https://bicea.org/14/048d613f7856ec040b72b9635c2455be',
    dataCfasync: 'false',
  },
  {
    id: 'standalone-9',
    unitNumber: 9,
    label: 'Standalone unit 9',
    src: 'https://afders.org/1/a7c5bf03820a3c80ddc40e7fc5407ceb',
    dataCfasync: 'false',
  },
] as const;

export const ALLOWED_DISPLAY_FORMATS: readonly AdDisplayFormatKey[] = [
  '728x90',
  '468x60',
  '320x50',
  '300x250',
  '160x300',
  '160x600',
  'native',
] as const;

export function isAllowedDisplayFormat(value: string | null): value is AdDisplayFormatKey {
  return value !== null && (ALLOWED_DISPLAY_FORMATS as readonly string[]).includes(value);
}

/**
 * Picks exactly ONE fitting supplied Adsterra format from the slot's ACTUAL
 * available width (after page/container padding). Never returns a unit wider
 * than the available slot width, preventing CSS downscaling and horizontal overflow.
 */
export function selectAdFormatForWidth(
  placement: AdPlacementKind,
  availableWidth: number
): AdDisplayFormatKey | null {
  if (!Number.isFinite(availableWidth) || availableWidth <= 0) {
    return null;
  }

  switch (placement) {
    case 'horizontal': {
      if (availableWidth >= 728) return '728x90';
      if (availableWidth >= 468) return '468x60';
      if (availableWidth >= 320) return '320x50';
      if (availableWidth >= 300) return '300x250';
      if (availableWidth >= 160) return '160x300';
      return null;
    }
    case 'in-content': {
      if (availableWidth >= 300) return '300x250';
      if (availableWidth >= 160) return '160x300';
      return null;
    }
    case 'sidebar-tall': {
      return availableWidth >= 160 ? '160x600' : null;
    }
    case 'sidebar-short': {
      return availableWidth >= 160 ? '160x300' : null;
    }
    case 'native': {
      return availableWidth >= 240 ? 'native' : null;
    }
    default:
      return null;
  }
}

export function getDisplayFormatDimensions(format: AdDisplayFormatKey): {
  width: number;
  height: number;
} {
  if (format === 'native') {
    return { width: 0, height: 260 };
  }
  const unit = ADSTERRA_BANNER_UNITS[format];
  return { width: unit.width, height: unit.height };
}

/**
 * Generates minimal, strictly allowlisted HTML for /ad-frame?unit=<format>.
 * Sets each banner's own isolated window.atOptions before loading its exact
 * publisher script so concurrent slots never overwrite one another.
 */
export function buildIsolatedAdFrameHtml(format: AdDisplayFormatKey): string {
  if (format === 'native') {
    return [
      '<!doctype html>',
      '<html lang="en">',
      '<head>',
      '<meta charset="utf-8">',
      '<meta name="referrer" content="origin">',
      '<meta name="viewport" content="width=device-width,initial-scale=1">',
      '<style>html,body{margin:0;padding:0;width:100%;background:transparent;overflow-x:hidden;}</style>',
      '</head>',
      '<body>',
      `<script async fetchpriority="${ADSTERRA_NATIVE_UNIT.fetchPriority}" referrerpolicy="origin" data-cfasync="${ADSTERRA_NATIVE_UNIT.dataCfasync}" src="${ADSTERRA_NATIVE_UNIT.src}"></script>`,
      `<div id="${ADSTERRA_NATIVE_UNIT.containerId}"></div>`,
      '</body>',
      '</html>',
    ].join('\n');
  }

  const unit = ADSTERRA_BANNER_UNITS[format];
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
    '<script>',
    '  atOptions = {',
    `    'key' : '${unit.key}',`,
    `    'format' : '${unit.format}',`,
    `    'height' : ${unit.height},`,
    `    'width' : ${unit.width},`,
    `    'params' : {}`,
    '  };',
    '</script>',
    `<script referrerpolicy="origin" data-cfasync="${unit.dataCfasync}" src="${unit.src}"></script>`,
    '</body>',
    '</html>',
  ].join('\n');
}
