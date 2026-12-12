import test from 'node:test';
import assert from 'node:assert/strict';

import { buildSiteConfig } from './config';
import {
  ADSTERRA_BANNER_UNITS,
  ADSTERRA_NATIVE_UNIT,
  ADSTERRA_STANDALONE_UNITS,
  buildIsolatedAdFrameHtml,
  isAllowedDisplayFormat,
  selectAdFormatForWidth,
} from './ads/units';
import { localePath, switchLocalePath } from './i18n/types';
import { getToolBySlug, getToolCountsByCategory, TOOL_REGISTRY } from './tools/registry';
import { searchTools } from './tools/search';
import {
  detectSignature,
  encodeBmpFromRgba,
  formatBytesDecimal,
  resolveUniqueBatchFilename,
  sanitizeSvg,
} from './image/signatures';
import {
  applySharpenConvolution,
  computeResizePlan,
  computeRotatedDimensions,
  computeWatermarkPlacement,
  extractDominantColors,
  mapPreviewCropToSource,
} from './image/geometry';
import { compareMetadataRemoval, type MetadataReport } from './image/metadata';
import { GUIDES } from './guides/content';

test('zero-env config builds safely with proposed canonical origin and disabled ads/analytics', () => {
  const cfg = buildSiteConfig({});
  assert.equal(cfg.brandName, 'ZunifyImage');
  assert.equal(cfg.canonicalOrigin, 'https://zunifyimage.zunify.site');
  assert.equal(cfg.allowIndexing, false);
  assert.equal(cfg.analyticsId, null);
  assert.equal(cfg.adsterra.enabled, false);
  assert.equal(cfg.adsterra.standaloneEnabled, false);
  assert.equal(cfg.adsterra.standaloneUnitsCount, 0);
  assert.equal(cfg.adsterra.units['728x90'].configured, false);
  assert.equal(
    cfg.footerCredit,
    '© 2026 ZunifyImage. | Develop By Naira Mustafa & M. Umar Efandi | Powered By Zunify LLC'
  );
});

test('NEXT_PUBLIC_ADSTERRA_ENABLED master switch enables all 9 supplied units without extra env vars and false disables all', () => {
  const offCfg = buildSiteConfig({
    NEXT_PUBLIC_ALLOW_INDEXING: 'false',
    NEXT_PUBLIC_ADSTERRA_ENABLED: 'false',
    NEXT_PUBLIC_ANALYTICS_ID: 'false',
  });
  assert.equal(offCfg.allowIndexing, false);
  assert.equal(offCfg.adsterra.enabled, false);
  assert.equal(offCfg.adsterra.units['728x90'].configured, false);
  assert.equal(offCfg.adsterra.standaloneEnabled, false);
  assert.equal(offCfg.analyticsId, null);

  const onCfg = buildSiteConfig({
    NEXT_PUBLIC_ADSTERRA_ENABLED: 'true',
  });
  assert.equal(onCfg.adsterra.enabled, true);
  assert.equal(onCfg.adsterra.standaloneEnabled, true);
  assert.equal(onCfg.adsterra.standaloneUnitsCount, 2);
  assert.equal(onCfg.adsterra.units['728x90'].configured, true);
  assert.equal(onCfg.adsterra.units['728x90'].src, 'https://bicea.org/22/0584492c4d5d0745426711554f7bac00');
  assert.equal(onCfg.adsterra.units['320x50'].src, 'https://bicea.org/22/052f61dfedb74a629c14b29aa4935a73');
  assert.equal(onCfg.adsterra.units['300x250'].src, 'https://bicea.org/22/74fcf3922b132719cfe0afd5c37a1739');
  assert.equal(onCfg.adsterra.units['468x60'].src, 'https://bicea.org/22/adcba2ffa257c6a57adcb532e7ab9f5f');
  assert.equal(onCfg.adsterra.units['160x300'].src, 'https://bicea.org/22/37e922a90beba6bfb8aca594e3ec028f');
  assert.equal(onCfg.adsterra.units['160x600'].src, 'https://bicea.org/22/ade0c2c44fc9e9659bc2b41b7cc10219');
  assert.equal(onCfg.adsterra.units.native.src, 'https://bicea.org/21/6f99048a51a298f59303eda1d029eace');
});

test('Adsterra supplied snippets, slot-width selector, and isolated frame HTML stay exact and overflow-free', () => {
  // Exact standalone unit URLs preserved
  assert.equal(ADSTERRA_STANDALONE_UNITS.length, 2);
  assert.equal(ADSTERRA_STANDALONE_UNITS[0].src, 'https://bicea.org/14/048d613f7856ec040b72b9635c2455be');
  assert.equal(ADSTERRA_STANDALONE_UNITS[1].src, 'https://afders.org/1/a7c5bf03820a3c80ddc40e7fc5407ceb');
  assert.equal(ADSTERRA_NATIVE_UNIT.containerId, 'container-6f99048a51a298f59303eda1d029eace');

  // Actual slot width selection (never wider than available width)
  assert.equal(selectAdFormatForWidth('horizontal', 1104), '728x90');
  assert.equal(selectAdFormatForWidth('horizontal', 728), '728x90');
  assert.equal(selectAdFormatForWidth('horizontal', 727), '468x60');
  assert.equal(selectAdFormatForWidth('horizontal', 720), '468x60');
  assert.equal(selectAdFormatForWidth('horizontal', 468), '468x60');
  assert.equal(selectAdFormatForWidth('horizontal', 467), '320x50');
  assert.equal(selectAdFormatForWidth('horizontal', 328), '320x50');
  assert.equal(selectAdFormatForWidth('horizontal', 320), '320x50');
  assert.equal(selectAdFormatForWidth('horizontal', 310), '300x250');
  assert.equal(selectAdFormatForWidth('horizontal', 0), null);

  assert.equal(selectAdFormatForWidth('in-content', 328), '300x250');
  assert.equal(selectAdFormatForWidth('in-content', 300), '300x250');
  assert.equal(selectAdFormatForWidth('in-content', 200), '160x300');
  assert.equal(selectAdFormatForWidth('in-content', 120), null);

  assert.equal(selectAdFormatForWidth('sidebar-tall', 180), '160x600');
  assert.equal(selectAdFormatForWidth('sidebar-tall', 0), null);
  assert.equal(selectAdFormatForWidth('sidebar-short', 180), '160x300');
  assert.equal(selectAdFormatForWidth('sidebar-short', 0), null);
  assert.equal(selectAdFormatForWidth('native', 328), 'native');
  assert.equal(selectAdFormatForWidth('native', 0), null);

  // Strict allowlist check
  assert.equal(isAllowedDisplayFormat('728x90'), true);
  assert.equal(isAllowedDisplayFormat('native'), true);
  assert.equal(isAllowedDisplayFormat('<script>alert(1)</script>'), false);

  // Isolated frame HTML sets atOptions BEFORE publisher script and sends origin referrer
  const html728 = buildIsolatedAdFrameHtml('728x90');
  const atOptsIdx = html728.indexOf('atOptions = {');
  const scriptIdx = html728.indexOf(ADSTERRA_BANNER_UNITS['728x90'].src);
  assert.ok(atOptsIdx > 0 && scriptIdx > atOptsIdx);
  assert.ok(html728.includes('meta name="referrer" content="origin"'));
  assert.ok(html728.includes('referrerpolicy="origin"'));
  assert.ok(html728.includes('data-cfasync="false"'));

  const htmlNative = buildIsolatedAdFrameHtml('native');
  assert.ok(htmlNative.includes('fetchpriority="high"'));
  assert.ok(htmlNative.includes('referrerpolicy="origin"'));
  assert.ok(htmlNative.includes('data-cfasync="false"'));
  assert.ok(htmlNative.includes(ADSTERRA_NATIVE_UNIT.src));
  assert.ok(htmlNative.includes(`id="${ADSTERRA_NATIVE_UNIT.containerId}"`));

  // Optional NEXT_PUBLIC_AD_FRAME_ORIGIN accepts only valid https origins
  const cfgWithAdOrigin = buildSiteConfig({
    NEXT_PUBLIC_ADSTERRA_ENABLED: 'true',
    NEXT_PUBLIC_AD_FRAME_ORIGIN: 'https://ads.zunifyimage.zunify.site/custom',
  });
  assert.equal(cfgWithAdOrigin.adsterra.adFrameOrigin, 'https://ads.zunifyimage.zunify.site');

  const cfgInvalidAdOrigin = buildSiteConfig({
    NEXT_PUBLIC_ADSTERRA_ENABLED: 'true',
    NEXT_PUBLIC_AD_FRAME_ORIGIN: 'http://insecure.example.com',
  });
  assert.equal(cfgInvalidAdOrigin.adsterra.adFrameOrigin, null);
});

test('Vercel Preview forces noindex even when NEXT_PUBLIC_ALLOW_INDEXING=true is inherited', () => {
  const previewCfg = buildSiteConfig({
    VERCEL_ENV: 'preview',
    NEXT_PUBLIC_SITE_URL: 'https://zunifyimage.zunify.site',
    NEXT_PUBLIC_ALLOW_INDEXING: 'true',
  });
  assert.equal(previewCfg.deploymentEnv, 'preview');
  assert.equal(previewCfg.isPreviewDeployment, true);
  assert.equal(previewCfg.allowIndexing, false);

  const prodCfg = buildSiteConfig({
    VERCEL_ENV: 'production',
    NEXT_PUBLIC_SITE_URL: 'https://zunifyimage.zunify.site/',
    NEXT_PUBLIC_ALLOW_INDEXING: 'true',
    NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: '',
    NEXT_PUBLIC_ANALYTICS_ID: '',
    NEXT_PUBLIC_ADSTERRA_ENABLED: 'false',
  });
  assert.equal(prodCfg.deploymentEnv, 'production');
  assert.equal(prodCfg.isPreviewDeployment, false);
  assert.equal(prodCfg.allowIndexing, true);
  assert.equal(prodCfg.canonicalOrigin, 'https://zunifyimage.zunify.site');
  assert.equal(prodCfg.googleSiteVerification, null);
  assert.equal(prodCfg.analyticsId, null);
  assert.equal(prodCfg.adsterra.enabled, false);
});

test('tool registry exposes 58 distinct working tools across 5 categories with unique slugs', () => {
  assert.ok(TOOL_REGISTRY.length >= 50, `Expected >= 50 tools, got ${TOOL_REGISTRY.length}`);
  const slugs = new Set(TOOL_REGISTRY.map((t) => t.slug));
  assert.equal(slugs.size, TOOL_REGISTRY.length, 'Every tool slug must be unique');

  const counts = getToolCountsByCategory();
  assert.ok(counts.convert >= 15);
  assert.ok(counts.compress >= 8);
  assert.ok(counts.dimensions >= 14);
  assert.ok(counts.edit >= 10);
  assert.ok(counts.batch >= 3);

  for (const tool of TOOL_REGISTRY) {
    assert.ok(tool.name.en.length > 2);
    assert.ok(tool.name.es.length > 2);
    assert.ok(tool.instructions.en.length > 10);
    assert.ok(tool.instructions.es.length > 10);
    assert.ok(tool.acceptedInputs.length > 0);
  }
});

test('bilingual search matches required familiar terms in EN and ES', () => {
  assert.ok(searchTools('en', 'jpg').length >= 5);
  assert.ok(searchTools('en', 'make image smaller').some((t) => t.category === 'compress'));
  assert.ok(searchTools('en', 'reduce file size').some((t) => t.category === 'compress'));
  assert.ok(searchTools('en', 'change dimensions').some((t) => t.category === 'dimensions'));
  assert.ok(searchTools('es', 'reducir peso').some((t) => t.category === 'compress'));
  assert.ok(searchTools('es', 'cambiar dimensiones').some((t) => t.category === 'dimensions'));
  assert.equal(searchTools('en', 'zzznomatchesxyz').length, 0);
});

test('guides all map to real configured tool slugs', () => {
  assert.equal(GUIDES.length, 6);
  for (const guide of GUIDES) {
    assert.ok(getToolBySlug(guide.matchingToolSlug), `Missing tool for guide ${guide.slug}`);
  }
});

test('locale path switching preserves equivalent pages', () => {
  assert.equal(localePath('en', '/tools/image-converter'), '/tools/image-converter');
  assert.equal(localePath('es', '/tools/image-converter'), '/es/tools/image-converter');
  assert.equal(switchLocalePath('/tools/image-converter', 'es'), '/es/tools/image-converter');
  assert.equal(switchLocalePath('/es/tools/image-converter', 'en'), '/tools/image-converter');
  assert.equal(switchLocalePath('/es', 'en'), '/');
  assert.equal(switchLocalePath('/', 'es'), '/es');
});

test('binary signature detector identifies JPEG, PNG, BMP, WebP, AVIF, HEIC, GIF, and rejects 0-byte', () => {
  assert.equal(detectSignature(new Uint8Array(0)).valid, false);

  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  assert.equal(detectSignature(jpeg).format, 'jpeg');

  // Minimal 2x2 RGBA BMP encoded via our encoder
  const rgba = new Uint8ClampedArray(2 * 2 * 4).fill(255);
  const bmp = encodeBmpFromRgba(rgba, 2, 2);
  const bmpSig = detectSignature(bmp);
  assert.equal(bmpSig.format, 'bmp');
  assert.equal(bmpSig.headerWidth, 2);
  assert.equal(bmpSig.headerHeight, 2);

  // AVIF ftyp header
  const avif = new Uint8Array(24);
  avif[3] = 24;
  avif.set([0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66], 4); // ftypavif
  assert.equal(detectSignature(avif).format, 'avif');

  // HEIC ftyp header
  const heic = new Uint8Array(24);
  heic[3] = 24;
  heic.set([0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63], 4); // ftypheic
  assert.equal(detectSignature(heic).format, 'heic');
});

test('SVG sanitizer allows clean SVG and blocks scripts, event handlers, foreignObject, and external URLs', () => {
  const clean = '<svg width="120" height="80" viewBox="0 0 120 80"><rect width="120" height="80" fill="#2563eb"/></svg>';
  const resClean = sanitizeSvg(clean);
  assert.equal(resClean.safe, true);
  assert.equal(resClean.width, 120);
  assert.equal(resClean.height, 80);

  assert.equal(sanitizeSvg('<svg><script>alert(1)</script></svg>').safe, false);
  assert.equal(sanitizeSvg('<svg onload="alert(1)"><rect/></svg>').safe, false);
  assert.equal(sanitizeSvg('<svg><foreignObject><div>x</div></foreignObject></svg>').safe, false);
  assert.equal(
    sanitizeSvg('<svg><image href="https://evil.example/a.png" width="10" height="10"/></svg>').safe,
    false
  );
});

test('decimal KB formatting uses 1 KB = 1,000 bytes consistently', () => {
  assert.equal(formatBytesDecimal(500), '500 B');
  assert.equal(formatBytesDecimal(100_000), '100 KB');
  assert.equal(formatBytesDecimal(200_000), '200 KB');
  assert.equal(formatBytesDecimal(1_500_000), '1.50 MB');
});

test('resize plan respects allowUpscale=false for small images inside large bounding box', () => {
  const noUpscale = computeResizePlan({
    srcWidth: 400,
    srcHeight: 300,
    mode: 'fit',
    targetWidth: 1200,
    targetHeight: 1200,
    percentage: 100,
    allowUpscale: false,
  });
  assert.equal(noUpscale.canvasWidth, 400);
  assert.equal(noUpscale.canvasHeight, 300);
  assert.equal(noUpscale.wasSkippedDueToNoUpscale, true);

  const withUpscale = computeResizePlan({
    srcWidth: 400,
    srcHeight: 300,
    mode: 'fit',
    targetWidth: 1200,
    targetHeight: 1200,
    percentage: 100,
    allowUpscale: true,
  });
  assert.equal(withUpscale.canvasWidth, 1200);
  assert.equal(withUpscale.canvasHeight, 900);
});

test('crop coordinate mapping maps CSS preview coordinates to exact source pixels', () => {
  // Portrait 1000x2000 displayed at 200x400 CSS pixels on mobile
  const mapped = mapPreviewCropToSource({
    displayRect: { x: 20, y: 40, width: 100, height: 150 },
    displayedWidth: 200,
    displayedHeight: 400,
    sourceWidth: 1000,
    sourceHeight: 2000,
  });
  assert.deepEqual(mapped, { x: 100, y: 200, width: 500, height: 750 });
});

test('watermark placement scales proportionally between preview and full export', () => {
  const full = computeWatermarkPlacement({
    canvasWidth: 2000,
    canvasHeight: 1000,
    itemWidth: 200,
    itemHeight: 100,
    anchor: 'bottom-right',
    marginPx: 40,
    referenceDimension: 1000,
  });
  const halfPreview = computeWatermarkPlacement({
    canvasWidth: 1000,
    canvasHeight: 500,
    itemWidth: 100,
    itemHeight: 50,
    anchor: 'bottom-right',
    marginPx: 40,
    referenceDimension: 1000,
  });
  assert.equal(full.x / 2000, halfPreview.x / 1000);
  assert.equal(full.y / 1000, halfPreview.y / 500);
});

test('rotation dimensions expand vs crop accurately', () => {
  assert.deepEqual(computeRotatedDimensions(800, 600, 90, 'expand'), {
    outWidth: 600,
    outHeight: 800,
  });
  assert.deepEqual(computeRotatedDimensions(800, 600, 30, 'crop'), {
    outWidth: 800,
    outHeight: 600,
  });
  const expanded = computeRotatedDimensions(800, 600, 45, 'expand');
  assert.ok(expanded.outWidth > 800 && expanded.outHeight > 600);
});

test('batch filename deduplication generates predictable unique names', () => {
  const used = new Set<string>();
  assert.equal(resolveUniqueBatchFilename('photo.jpg', 'webp', used), 'photo.webp');
  assert.equal(resolveUniqueBatchFilename('photo.png', 'webp', used), 'photo-2.webp');
  assert.equal(resolveUniqueBatchFilename('PHOTO.JPEG', 'webp', used), 'PHOTO-3.webp');
});

test('sharpen convolution and palette extraction operate cleanly on pixel buffers', () => {
  const rgba = new Uint8ClampedArray(4 * 4 * 4);
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] = 30;
    rgba[i + 1] = 120;
    rgba[i + 2] = 220;
    rgba[i + 3] = 255;
  }
  const sharp = applySharpenConvolution(rgba, 4, 4, 50);
  assert.equal(sharp.length, rgba.length);

  const palette = extractDominantColors(rgba, 4);
  assert.equal(palette.length, 1);
  assert.equal(palette[0].hex, '#1E78DC');
});

test('metadata removal comparison detects removed GPS and camera tags', () => {
  const before: MetadataReport = {
    entries: [
      { group: 'Camera & EXIF', key: 'Make', value: 'TestCam' },
      { group: 'GPS Location', key: 'GPSLatitude', value: '37.7749' },
    ],
    hasGps: true,
    hasCameraExif: true,
    orientation: 6,
    uninspectedNotes: [],
  };
  const after: MetadataReport = {
    entries: [],
    hasGps: false,
    hasCameraExif: false,
    orientation: 1,
    uninspectedNotes: [],
  };
  const diff = compareMetadataRemoval(before, after);
  assert.equal(diff.verifiedClean, true);
  assert.equal(diff.removedFields.length, 2);
  assert.equal(diff.remainingFields.length, 0);
});

test('photo editor cumulative state chains crop, rotate, resize, and history cleanly', async () => {
  const {
    applyCropStep,
    applyRotateStep,
    buildEditedFilename,
    commitEditorHistory,
    commitFromOriginSnapshot,
    computeFinalEditorDimensions,
    createEditorHistory,
    createInitialEditorSnapshot,
    redoEditorHistory,
    replacePresentWithoutHistory,
    undoEditorHistory,
    updateResizeDimensions,
  } = await import('./image/editorState');

  // Open 1200x800 -> Crop square 800x800 -> Resize 600x600 (locked aspect)
  const initial = createInitialEditorSnapshot(1200, 800, false, 'image/webp');
  let hist = createEditorHistory(initial);

  const cropped = applyCropStep(hist.present, 1200, 800, {
    x: 200,
    y: 0,
    width: 800,
    height: 800,
  });
  hist = commitEditorHistory(hist, cropped);
  assert.deepEqual(computeFinalEditorDimensions(1200, 800, hist.present), {
    width: 800,
    height: 800,
    geoWidth: 800,
    geoHeight: 800,
  });

  const resized = updateResizeDimensions(hist.present, 1200, 800, 'width', 600);
  hist = commitEditorHistory(hist, resized);
  assert.deepEqual(computeFinalEditorDimensions(1200, 800, hist.present), {
    width: 600,
    height: 600,
    geoWidth: 800,
    geoHeight: 800,
  });

  // Non-square crop 800x500 -> Rotate 90° right swaps to 500x800
  let rectHist = createEditorHistory(createInitialEditorSnapshot(800, 500, false, 'image/jpeg'));
  const rotated = applyRotateStep(rectHist.present, 800, 500, 90);
  rectHist = commitEditorHistory(rectHist, rotated);
  assert.deepEqual(computeFinalEditorDimensions(800, 500, rectHist.present), {
    width: 500,
    height: 800,
    geoWidth: 500,
    geoHeight: 800,
  });

  // Undo reverts orientation, Redo reapplies it
  rectHist = undoEditorHistory(rectHist);
  assert.equal(computeFinalEditorDimensions(800, 500, rectHist.present).width, 800);
  assert.equal(computeFinalEditorDimensions(800, 500, rectHist.present).height, 500);
  rectHist = redoEditorHistory(rectHist);
  assert.equal(computeFinalEditorDimensions(800, 500, rectHist.present).width, 500);
  assert.equal(computeFinalEditorDimensions(800, 500, rectHist.present).height, 800);

  // Slider drag across multiple intermediate ticks groups into ONE history entry
  const origin = hist.present;
  const pastCountBefore = hist.past.length;
  hist = replacePresentWithoutHistory(hist, {
    ...hist.present,
    watermark: { ...hist.present.watermark, opacity: 50 },
  });
  hist = replacePresentWithoutHistory(hist, {
    ...hist.present,
    watermark: { ...hist.present.watermark, opacity: 35 },
  });
  hist = commitFromOriginSnapshot(hist, origin, hist.present);
  assert.equal(hist.past.length, pastCountBefore + 1);
  assert.equal(undoEditorHistory(hist).present.watermark.opacity, origin.watermark.opacity);

  // Filename formatting
  assert.equal(buildEditedFilename('photo.jpg', 'image/webp'), 'photo-edited.webp');
  assert.equal(buildEditedFilename('photo-edited.png', 'image/jpeg'), 'photo-edited.jpg');
});

test('Bug D: HEIC guard rejects >48 MP before ImageData allocation and always frees every native handle', async () => {
  const { decodeHeicWithHandles, HeicGuardError } = await import('./image/heicGuard');

  // 1) Oversized HEIC (8000 x 7000 = 56 MP > 48 MP) must fail BEFORE allocateImageData and free all handles
  let allocatedCount = 0;
  let freedHandles = 0;
  const oversizedHandles = [
    {
      get_width: () => 8000,
      get_height: () => 7000,
      display: () => {
        throw new Error('display must not be called for oversized HEIC');
      },
      free: () => {
        freedHandles += 1;
      },
    },
    {
      get_width: () => 400,
      get_height: () => 300,
      display: () => {},
      free: () => {
        freedHandles += 1;
      },
    },
  ];

  await assert.rejects(
    () =>
      decodeHeicWithHandles(oversizedHandles, {
        allocateImageData: () => {
          allocatedCount += 1;
          return { width: 8000, height: 7000 };
        },
      }),
    (err: unknown) => err instanceof HeicGuardError && err.code === 'PIXEL_LIMIT'
  );
  assert.equal(allocatedCount, 0, 'allocateImageData must not run when exceeding 48 MP');
  assert.equal(freedHandles, 2, 'every native HEIF handle must be freed on rejection');

  // 2) Display failure still frees every handle
  let freedOnError = 0;
  await assert.rejects(
    () =>
      decodeHeicWithHandles<{ width: number; height: number }>(
        [
          {
            get_width: () => 640,
            get_height: () => 480,
            display: (_img, cb) => cb(null),
            free: () => {
              freedOnError += 1;
            },
          },
        ],
        {
          allocateImageData: (w, h) => ({ width: w, height: h }),
        }
      ),
    (err: unknown) => err instanceof HeicGuardError && err.code === 'CORRUPT'
  );
  assert.equal(freedOnError, 1);

  // 3) Pre-aborted signal frees handles without allocation
  const controller = new AbortController();
  controller.abort();
  let freedOnAbort = 0;
  let allocatedOnAbort = 0;
  await assert.rejects(
    () =>
      decodeHeicWithHandles<{ width: number; height: number }>(
        [
          {
            get_width: () => 320,
            get_height: () => 240,
            display: (_img, cb) => cb({ width: 320, height: 240 }),
            free: () => {
              freedOnAbort += 1;
            },
          },
        ],
        {
          signal: controller.signal,
          allocateImageData: (w, h) => {
            allocatedOnAbort += 1;
            return { width: w, height: h };
          },
        }
      ),
    (err: unknown) => err instanceof HeicGuardError && err.code === 'CANCELLED'
  );
  assert.equal(allocatedOnAbort, 0);
  assert.equal(freedOnAbort, 1);

  // 4) Valid multi-frame HEIC decodes requested frame and frees all handles
  let freedOnSuccess = 0;
  const decoded = await decodeHeicWithHandles<{ width: number; height: number }>(
    [
      {
        get_width: () => 100,
        get_height: () => 80,
        display: (img, cb) => cb(img),
        free: () => {
          freedOnSuccess += 1;
        },
      },
      {
        get_width: () => 200,
        get_height: () => 150,
        display: (img, cb) => cb(img),
        free: () => {
          freedOnSuccess += 1;
        },
      },
    ],
    {
      requestedFrameIndex: 1,
      allocateImageData: (w, h) => ({ width: w, height: h }),
    }
  );
  assert.equal(decoded.width, 200);
  assert.equal(decoded.height, 150);
  assert.equal(decoded.frameCount, 2);
  assert.equal(decoded.frameIndex, 1);
  assert.equal(freedOnSuccess, 2);
});

test('Bug A: Watermark overlay retention keeps Logo A & Logo B alive across Undo/Redo until unreachable', async () => {
  const {
    collectReferencedOverlayIds,
    commitEditorHistory,
    createEditorHistory,
    createInitialEditorSnapshot,
    findUnreferencedOverlayIds,
    redoEditorHistory,
    undoEditorHistory,
  } = await import('./image/editorState');

  const initial = createInitialEditorSnapshot(800, 600, false, 'image/png');
  let hist = createEditorHistory(initial);

  // Add Logo A
  hist = commitEditorHistory(hist, {
    ...hist.present,
    watermark: { ...hist.present.watermark, hasImageOverlay: true, overlayAssetId: 'logo-a' },
  });
  // Replace with Logo B
  hist = commitEditorHistory(hist, {
    ...hist.present,
    watermark: { ...hist.present.watermark, hasImageOverlay: true, overlayAssetId: 'logo-b' },
  });

  // Both Logo A (in past) and Logo B (in present) must remain referenced
  const refAfterB = collectReferencedOverlayIds(hist);
  assert.equal(refAfterB.has('logo-a'), true);
  assert.equal(refAfterB.has('logo-b'), true);
  assert.deepEqual(findUnreferencedOverlayIds(['logo-a', 'logo-b'], hist), []);

  // Undo back to Logo A -> Logo B is still in future, so neither is evicted
  hist = undoEditorHistory(hist);
  assert.equal(hist.present.watermark.overlayAssetId, 'logo-a');
  assert.deepEqual(findUnreferencedOverlayIds(['logo-a', 'logo-b'], hist), []);

  // Redo back to Logo B -> Logo B is active again
  hist = redoEditorHistory(hist);
  assert.equal(hist.present.watermark.overlayAssetId, 'logo-b');

  // Undo back to Logo A, then branch with Logo C -> Logo B drops from future and becomes eligible for GC
  hist = undoEditorHistory(hist);
  hist = commitEditorHistory(hist, {
    ...hist.present,
    watermark: { ...hist.present.watermark, hasImageOverlay: true, overlayAssetId: 'logo-c' },
  });
  assert.deepEqual(findUnreferencedOverlayIds(['logo-a', 'logo-b', 'logo-c'], hist), ['logo-b']);
});

test('Bug B: Generation guard aborts prior in-flight loads and rejects stale completions', async () => {
  const { createGenerationGuard } = await import('./image/editorState');
  const guard = createGenerationGuard();

  const first = guard.begin();
  assert.equal(first.signal.aborted, false);
  assert.equal(guard.isCurrent(first.generation), true);

  const second = guard.begin();
  assert.equal(first.signal.aborted, true, 'starting a newer load must abort prior signal');
  assert.equal(guard.isCurrent(first.generation), false);
  assert.equal(second.signal.aborted, false);
  assert.equal(guard.isCurrent(second.generation), true);

  guard.invalidate();
  assert.equal(second.signal.aborted, true);
  assert.equal(guard.isCurrent(second.generation), false);
});

test('Cloud persistence serialization, upload validation, revision conflict, and asset dependency rules', async () => {
  const {
    applyCropStep,
    applyRotateStep,
    createInitialEditorSnapshot,
    deserializePersistedEditorState,
    EDITOR_STATE_SCHEMA_VERSION,
    serializeEditorSnapshot,
    updateResizeDimensions,
  } = await import('./image/editorState');
  const {
    evaluateAssetDeletionDependencies,
    evaluateRevisionConflict,
    normalizeProjectEditorState,
    sanitizeStoredFilename,
    validateCloudUploadConstraints,
  } = await import('./cloud/validation');

  // 1) Non-destructive snapshot serialization round-trip
  let snap = createInitialEditorSnapshot(1600, 1200, false, 'image/webp');
  snap = applyCropStep(snap, 1600, 1200, { x: 100, y: 100, width: 1000, height: 800 });
  snap = applyRotateStep(snap, 1600, 1200, 90);
  snap = updateResizeDimensions(snap, 1600, 1200, 'width', 600);
  snap = {
    ...snap,
    watermark: {
      ...snap.watermark,
      text: 'ZunifyImage',
      hasImageOverlay: true,
      overlayAssetId: '11111111-1111-4111-8111-111111111111',
    },
  };

  const persisted = serializeEditorSnapshot(snap);
  assert.equal(persisted.schemaVersion, EDITOR_STATE_SCHEMA_VERSION);
  assert.equal(persisted.geometrySteps.length, 2);
  const restored = deserializePersistedEditorState(persisted);
  assert.deepEqual(restored, snap);

  const strippedWatermark = normalizeProjectEditorState(persisted, null);
  assert.equal(strippedWatermark.watermark.hasImageOverlay, false);
  assert.equal(strippedWatermark.watermark.overlayAssetId, null);

  // 2) Upload validation rules
  assert.equal(
    validateCloudUploadConstraints({
      detectedFormat: 'png',
      byteSize: 1024 * 500,
      purpose: 'original',
      width: 1200,
      height: 800,
    }).allowed,
    true
  );
  assert.equal(
    validateCloudUploadConstraints({
      detectedFormat: 'svg',
      byteSize: 1024,
      purpose: 'original',
    }).code,
    'UNSUPPORTED_FORMAT'
  );
  assert.equal(
    validateCloudUploadConstraints({
      detectedFormat: 'jpeg',
      byteSize: 0,
      purpose: 'original',
    }).code,
    'ZERO_BYTE'
  );
  assert.equal(
    validateCloudUploadConstraints({
      detectedFormat: 'jpeg',
      byteSize: 30 * 1024 * 1024,
      purpose: 'original',
    }).code,
    'FILE_TOO_LARGE'
  );
  assert.equal(
    validateCloudUploadConstraints({
      detectedFormat: 'heic',
      byteSize: 4 * 1024 * 1024,
      purpose: 'original',
      width: 10000,
      height: 6000,
    }).code,
    'PIXEL_LIMIT'
  );

  // 3) Optimistic concurrency check
  assert.deepEqual(evaluateRevisionConflict({ currentRevision: 3, expectedRevision: 3 }), {
    ok: true,
    nextRevision: 4,
  });
  assert.deepEqual(evaluateRevisionConflict({ currentRevision: 4, expectedRevision: 3 }), {
    ok: false,
    code: 'REVISION_CONFLICT',
  });

  // 4) Asset deletion dependency check
  const projects = [
    {
      id: 'p1',
      title: 'Hero Banner',
      originalAssetId: 'a-orig',
      watermarkAssetId: 'a-logo',
    },
    {
      id: 'p2',
      title: 'Self Ref',
      originalAssetId: 'a-both',
      watermarkAssetId: 'a-both',
    },
  ];
  const unused = evaluateAssetDeletionDependencies('a-free', projects);
  assert.equal(unused.canDeleteDirectly, true);
  assert.equal(unused.blockingProjects.length, 0);

  const origBlocked = evaluateAssetDeletionDependencies('a-orig', projects);
  assert.equal(origBlocked.canDeleteDirectly, false);
  assert.deepEqual(origBlocked.blockingProjects, [
    { id: 'p1', title: 'Hero Banner', role: 'original' },
  ]);

  const logoBlocked = evaluateAssetDeletionDependencies('a-logo', projects);
  assert.equal(logoBlocked.canDeleteDirectly, false);
  assert.deepEqual(logoBlocked.blockingProjects, [
    { id: 'p1', title: 'Hero Banner', role: 'watermark' },
  ]);

  const bothBlocked = evaluateAssetDeletionDependencies('a-both', projects);
  assert.equal(bothBlocked.canDeleteDirectly, false);
  assert.deepEqual(bothBlocked.blockingProjects, [
    { id: 'p2', title: 'Self Ref', role: 'both' },
  ]);

  // 5) Stored filename sanitization
  assert.equal(sanitizeStoredFilename('foo/bar\\baz\r\n.png'), 'foo-bar-baz-.png');
});

test('Phase 1 Editor v2: flip, custom rotation, adjustments, canvas padding, v1->v2 compatibility, and unsaved detection', async () => {
  const {
    applyFlipStep,
    commitEditorHistory,
    computeFinalEditorDimensions,
    createEditorHistory,
    createInitialEditorSnapshot,
    DEFAULT_CUSTOM_ROTATION,
    DEFAULT_EDITOR_ADJUSTMENTS,
    DEFAULT_EDITOR_CANVAS,
    deserializePersistedEditorState,
    EDITOR_STATE_SCHEMA_VERSION,
    hasUnsavedEditorChanges,
    redoEditorHistory,
    serializeEditorSnapshot,
    undoEditorHistory,
  } = await import('./image/editorState');

  assert.equal(EDITOR_STATE_SCHEMA_VERSION, 2);

  const initial = createInitialEditorSnapshot(1000, 600, false, 'image/png');
  assert.equal(
    hasUnsavedEditorChanges({
      hasSource: true,
      currentSnapshot: initial,
      baselineSnapshot: initial,
    }),
    false
  );

  let hist = createEditorHistory(initial);

  // Flip H + Flip V
  hist = commitEditorHistory(hist, applyFlipStep(hist.present, 'h'));
  hist = commitEditorHistory(hist, applyFlipStep(hist.present, 'v'));
  assert.equal(hist.present.geometrySteps.length, 2);
  assert.equal(
    hasUnsavedEditorChanges({
      hasSource: true,
      currentSnapshot: hist.present,
      baselineSnapshot: initial,
    }),
    true
  );

  // Custom rotation expand vs crop
  const rotExpand = {
    ...hist.present,
    customRotation: { angle: 45, edgeBehavior: 'expand' as const },
  };
  const dimsExpanded = computeFinalEditorDimensions(1000, 600, rotExpand);
  assert.ok(dimsExpanded.width > 1000 && dimsExpanded.height > 600);

  const rotCrop = {
    ...hist.present,
    customRotation: { angle: 45, edgeBehavior: 'crop' as const },
  };
  const dimsCropped = computeFinalEditorDimensions(1000, 600, rotCrop);
  assert.equal(dimsCropped.width, 1000);
  assert.equal(dimsCropped.height, 600);

  // Canvas padding expands final dimensions
  const padded = {
    ...hist.present,
    adjustments: { ...DEFAULT_EDITOR_ADJUSTMENTS, brightness: 120, sharpen: 35, blur: 2 },
    canvas: {
      ...DEFAULT_EDITOR_CANVAS,
      cornerRadius: 24,
      transparentBackground: false,
      backgroundColor: '#112233',
      padTop: 20,
      padRight: 30,
      padBottom: 40,
      padLeft: 10,
    },
  };
  hist = commitEditorHistory(hist, padded);
  const dimsPadded = computeFinalEditorDimensions(1000, 600, hist.present);
  assert.equal(dimsPadded.width, 1040);
  assert.equal(dimsPadded.height, 660);

  // Round-trip v2 serialization
  const persistedV2 = serializeEditorSnapshot(hist.present);
  assert.equal(persistedV2.schemaVersion, 2);
  const restoredV2 = deserializePersistedEditorState(persistedV2);
  assert.deepEqual(restoredV2, hist.present);

  // Undo & Redo preserve v2 state
  hist = undoEditorHistory(hist);
  assert.equal(hist.present.canvas.cornerRadius, 0);
  hist = redoEditorHistory(hist);
  assert.equal(hist.present.canvas.cornerRadius, 24);
  assert.equal(hist.present.adjustments.brightness, 120);

  // Backward compatibility: v1 persisted project deserializes cleanly with v2 defaults
  const legacyV1 = {
    schemaVersion: 1 as const,
    geometrySteps: [{ type: 'rotate' as const, delta: 90 as const }],
    resize: { enabled: false, width: 600, height: 1000, lockAspect: true },
    watermark: initial.watermark,
    exportSettings: initial.exportSettings,
  };
  const migrated = deserializePersistedEditorState(legacyV1);
  assert.deepEqual(migrated.customRotation, DEFAULT_CUSTOM_ROTATION);
  assert.deepEqual(migrated.adjustments, DEFAULT_EDITOR_ADJUSTMENTS);
  assert.deepEqual(migrated.canvas, DEFAULT_EDITOR_CANVAS);
  assert.equal(migrated.geometrySteps.length, 1);
});

test('Phase 1 security: fixed-window rate limiter and auth proxy allowlist enforce strict boundaries', async () => {
  const { evaluateFixedWindowRateLimit, RATE_LIMIT_POLICIES } = await import('./cloud/rateLimitLogic');
  const { getAuthProxyRateLimitPolicy, isAuthProxyPathAllowed } = await import('./auth/proxyPolicy');

  const now = 1_700_000_050_000;
  const windowStart = 1_700_000_000_000;

  // Allowed up to limit
  const ok = evaluateFixedWindowRateLimit({
    currentCount: 4,
    limit: 5,
    windowStartMs: windowStart,
    windowSeconds: 60,
    nowMs: now,
  });
  assert.equal(ok.allowed, true);
  assert.equal(ok.remaining, 0);
  assert.equal(ok.retryAfterSeconds, 0);

  // Blocked on limit + 1 with positive Retry-After
  const blocked = evaluateFixedWindowRateLimit({
    currentCount: 5,
    limit: 5,
    windowStartMs: windowStart,
    windowSeconds: 60,
    nowMs: now,
  });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.equal(blocked.retryAfterSeconds, 10);

  // Auth proxy allowlist permits known Neon Auth endpoints & blocks disallowed/traversal paths
  assert.equal(isAuthProxyPathAllowed('POST', ['sign-in', 'email']).allowed, true);
  assert.equal(isAuthProxyPathAllowed('GET', ['get-session']).allowed, true);
  assert.equal(isAuthProxyPathAllowed('POST', ['change-password']).allowed, true);
  assert.equal(isAuthProxyPathAllowed('POST', ['delete-user']).allowed, true);
  assert.equal(isAuthProxyPathAllowed('GET', ['sign-in', 'email']).allowed, false);
  assert.equal(isAuthProxyPathAllowed('POST', ['admin', 'list-users']).allowed, false);
  assert.equal(isAuthProxyPathAllowed('POST', ['..', 'secret']).allowed, false);
  assert.equal(isAuthProxyPathAllowed('DELETE', ['session']).allowed, false);

  // Sensitive POST endpoints map to strict rate limit policies
  assert.equal(
    getAuthProxyRateLimitPolicy('POST', 'sign-in/email')?.scope,
    RATE_LIMIT_POLICIES.authSignIn.scope
  );
  assert.equal(
    getAuthProxyRateLimitPolicy('POST', 'delete-user')?.scope,
    RATE_LIMIT_POLICIES.accountDelete.scope
  );
  assert.equal(getAuthProxyRateLimitPolicy('GET', 'get-session'), null);
});

test('Phase 1 storage cleanup worker: exponential backoff, terminal failure, and active reference guard', async () => {
  const {
    clampCleanupBatchSize,
    CLEANUP_MAX_ATTEMPTS,
    computeCleanupRetryDelaySeconds,
    evaluateCleanupJobOutcome,
    isProviderKeyStillReferenced,
  } = await import('./storage/cleanupWorkerLogic');

  assert.equal(computeCleanupRetryDelaySeconds(1), 60);
  assert.equal(computeCleanupRetryDelaySeconds(2), 120);
  assert.equal(computeCleanupRetryDelaySeconds(3), 240);
  assert.equal(computeCleanupRetryDelaySeconds(20), 6 * 60 * 60);

  const done = evaluateCleanupJobOutcome({ attemptsAfterRun: 1, succeeded: true, nowMs: 1000 });
  assert.equal(done.nextStatus, 'completed');
  assert.equal(done.nextRetryAt, null);

  const retry = evaluateCleanupJobOutcome({ attemptsAfterRun: 2, succeeded: false, nowMs: 1000 });
  assert.equal(retry.nextStatus, 'pending');
  assert.ok(retry.nextRetryAt && retry.nextRetryAt.getTime() === 1000 + 120_000);

  const failed = evaluateCleanupJobOutcome({
    attemptsAfterRun: CLEANUP_MAX_ATTEMPTS,
    succeeded: false,
    nowMs: 1000,
  });
  assert.equal(failed.nextStatus, 'failed');
  assert.equal(failed.nextRetryAt, null);

  const activeAssets = [
    { providerFileKey: 'key-orig-1', previewFileKey: 'key-prev-1' },
    { providerFileKey: 'key-orig-2', previewFileKey: null },
  ];
  assert.equal(isProviderKeyStillReferenced('key-orig-1', activeAssets), true);
  assert.equal(isProviderKeyStillReferenced('key-prev-1', activeAssets), true);
  assert.equal(isProviderKeyStillReferenced('key-orphan', activeAssets), false);

  assert.equal(clampCleanupBatchSize(undefined), 25);
  assert.equal(clampCleanupBatchSize(0), 1);
  assert.equal(clampCleanupBatchSize(500), 100);
});

test('Phase 1 validations: avatar constraints, privacy-safe tool slug, account deletion confirmation, and initials', async () => {
  const {
    computeInitialsFromName,
    deleteAccountBodySchema,
    toolSlugSchema,
    validateCloudUploadConstraints,
  } = await import('./cloud/validation');

  // Avatar upload constraints: <= 4MB, <= 2048px, JPEG/PNG/WebP only
  assert.equal(
    validateCloudUploadConstraints({
      detectedFormat: 'webp',
      byteSize: 200 * 1024,
      purpose: 'avatar',
      width: 512,
      height: 512,
    }).allowed,
    true
  );
  assert.equal(
    validateCloudUploadConstraints({
      detectedFormat: 'svg',
      byteSize: 2000,
      purpose: 'avatar',
    }).code,
    'UNSUPPORTED_FORMAT'
  );
  assert.equal(
    validateCloudUploadConstraints({
      detectedFormat: 'png',
      byteSize: 5 * 1024 * 1024,
      purpose: 'avatar',
      width: 512,
      height: 512,
    }).code,
    'FILE_TOO_LARGE'
  );
  assert.equal(
    validateCloudUploadConstraints({
      detectedFormat: 'jpeg',
      byteSize: 100 * 1024,
      purpose: 'avatar',
      width: 4096,
      height: 1024,
    }).code,
    'PIXEL_LIMIT'
  );

  // Tool slug validation
  assert.equal(toolSlugSchema.safeParse('image-editor').success, true);
  assert.equal(toolSlugSchema.safeParse('../etc/passwd').success, false);
  assert.equal(toolSlugSchema.safeParse('UPPERCASE').success, false);

  // Account deletion requires exact 'DELETE'
  assert.equal(deleteAccountBodySchema.safeParse({ confirmationText: 'DELETE' }).success, true);
  assert.equal(deleteAccountBodySchema.safeParse({ confirmationText: 'delete' }).success, false);

  // Avatar initials fallback
  assert.equal(computeInitialsFromName('Naira Mustafa', 'naira@example.com'), 'NM');
  assert.equal(computeInitialsFromName('', 'umar@example.com'), 'UM');
});

test('Phase 2 AES-256-GCM envelope encryption: key validation, opaque filenames, SHA-256 roundtrip, tamper/AAD rejection, and key rotation', async () => {
  const { createHash, randomBytes } = await import('node:crypto');
  const {
    ASSET_ENCRYPTION_VERSION,
    buildMasterKeyRing,
    decryptAssetBytes,
    encryptAssetBytes,
    ENVELOPE_MAGIC,
    generateOpaqueStorageFilename,
    parseMasterKeyMaterial,
  } = await import('./storage/encryption');
  const { detectSignature } = await import('./image/signatures');

  // 1) Strict 32-byte key validation (Base64 & Hex)
  const keyV1Bytes = randomBytes(32);
  const keyV1Base64 = keyV1Bytes.toString('base64');
  const keyV2Bytes = randomBytes(32);
  const keyV2Hex = keyV2Bytes.toString('hex');

  assert.equal(parseMasterKeyMaterial(keyV1Base64).length, 32);
  assert.equal(parseMasterKeyMaterial(keyV2Hex).length, 32);
  assert.throws(() => parseMasterKeyMaterial(''), /INVALID_ENCRYPTION_KEY/);
  assert.throws(() => parseMasterKeyMaterial('short-key'), /INVALID_ENCRYPTION_KEY/);
  assert.throws(
    () => parseMasterKeyMaterial(randomBytes(16).toString('base64')),
    /INVALID_ENCRYPTION_KEY/
  );
  assert.throws(
    () => parseMasterKeyMaterial(Buffer.alloc(32, 0).toString('base64')),
    /INVALID_ENCRYPTION_KEY/
  );

  // 2) Opaque provider filename contains zero PII or image extension
  const opaque1 = generateOpaqueStorageFilename();
  const opaque2 = generateOpaqueStorageFilename();
  assert.match(opaque1, /^zimg-[0-9a-f]{32}\.zenc$/);
  assert.notEqual(opaque1, opaque2);

  // 3) Encrypt real PNG signature + payload bytes
  const pngHeader = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    0x00, 0x00, 0x04, 0xb0, 0x00, 0x00, 0x03, 0x20,
    0x08, 0x06, 0x00, 0x00, 0x00,
  ]);
  const plaintext = Buffer.concat([pngHeader, randomBytes(1024)]);
  const originalSha256 = createHash('sha256').update(plaintext).digest('hex');
  assert.equal(detectSignature(plaintext).format, 'png');

  const ringV1 = buildMasterKeyRing({ activeKeyRaw: keyV1Base64, activeKeyVersion: 'v1' });
  const ctxA = {
    assetId: '11111111-1111-4111-8111-111111111111',
    ownerId: 'user-a-id',
    variant: 'original' as const,
  };

  const env1 = encryptAssetBytes(plaintext, ctxA, ringV1);
  const env2 = encryptAssetBytes(plaintext, ctxA, ringV1);

  assert.equal(env1.encryptionVersion, ASSET_ENCRYPTION_VERSION);
  assert.equal(env1.keyVersion, 'v1');
  assert.equal(env1.encryptedByteSize, plaintext.length + ENVELOPE_MAGIC.length);
  // Unique random per-object nonce & wrapped DEK across encryptions
  assert.notEqual(env1.encryptionNonce, env2.encryptionNonce);
  assert.notEqual(env1.wrappedDek, env2.wrappedDek);

  // Raw encrypted bytes MUST NOT decode as PNG or any known image format
  assert.equal(detectSignature(env1.encryptedPayload).valid, false);
  assert.equal(
    Buffer.from(env1.encryptedPayload.subarray(0, ENVELOPE_MAGIC.length)).equals(ENVELOPE_MAGIC),
    true
  );

  // Roundtrip decrypt matches original SHA-256 bit-for-bit
  const decrypted = decryptAssetBytes(env1.encryptedPayload, env1, ctxA, ringV1);
  assert.equal(createHash('sha256').update(decrypted).digest('hex'), originalSha256);

  // 4) Tamper & Cross-Owner AAD Rejection
  const tamperedCiphertext = new Uint8Array(env1.encryptedPayload);
  tamperedCiphertext[tamperedCiphertext.length - 1] ^= 0x01;
  assert.throws(
    () => decryptAssetBytes(tamperedCiphertext, env1, ctxA, ringV1),
    /ASSET_DECRYPTION_FAILED/
  );

  const badMagic = new Uint8Array(env1.encryptedPayload);
  badMagic[0] ^= 0xff;
  assert.throws(() => decryptAssetBytes(badMagic, env1, ctxA, ringV1), /ASSET_DECRYPTION_FAILED/);

  // Wrong ownerId (User B attempting to decrypt User A's object)
  assert.throws(
    () => decryptAssetBytes(env1.encryptedPayload, env1, { ...ctxA, ownerId: 'user-b-id' }, ringV1),
    /ASSET_DECRYPTION_FAILED/
  );

  // Wrong assetId
  assert.throws(
    () =>
      decryptAssetBytes(
        env1.encryptedPayload,
        env1,
        { ...ctxA, assetId: '22222222-2222-4222-8222-222222222222' },
        ringV1
      ),
    /ASSET_DECRYPTION_FAILED/
  );

  // Wrong variant ('preview' instead of 'original')
  assert.throws(
    () => decryptAssetBytes(env1.encryptedPayload, env1, { ...ctxA, variant: 'preview' }, ringV1),
    /ASSET_DECRYPTION_FAILED/
  );

  // 5) Key Rotation: rotate active key to v2 while retaining v1 in legacyKeysJson
  const rotatedRing = buildMasterKeyRing({
    activeKeyRaw: keyV2Hex,
    activeKeyVersion: 'v2',
    legacyKeysJson: JSON.stringify({ v1: keyV1Base64 }),
  });

  // Historical v1 object still decrypts seamlessly after rotation
  const decryptedAfterRotation = decryptAssetBytes(env1.encryptedPayload, env1, ctxA, rotatedRing);
  assert.equal(createHash('sha256').update(decryptedAfterRotation).digest('hex'), originalSha256);

  // New object encrypts under v2 and decrypts under rotatedRing (but fails under old v1-only ring)
  const envV2 = encryptAssetBytes(plaintext, ctxA, rotatedRing);
  assert.equal(envV2.keyVersion, 'v2');
  assert.equal(
    createHash('sha256')
      .update(decryptAssetBytes(envV2.encryptedPayload, envV2, ctxA, rotatedRing))
      .digest('hex'),
    originalSha256
  );
  assert.throws(
    () => decryptAssetBytes(envV2.encryptedPayload, envV2, ctxA, ringV1),
    /ENCRYPTION_KEY_UNAVAILABLE/
  );
});

test('Phase 2 storage usage calculation & runtime upload limits never invent quotas', async () => {
  const { computeStorageUsageSummary, validateCloudUploadConstraints } = await import(
    './cloud/validation'
  );

  const rows = [
    { purpose: 'original', byteSize: 100000, encryptedByteSize: 100008, previewEncryptedByteSize: 12008 },
    { purpose: 'watermark', byteSize: 20000, encryptedByteSize: 20008, previewEncryptedByteSize: null },
    { purpose: 'avatar', byteSize: 30000, encryptedByteSize: 30008, previewEncryptedByteSize: null },
  ];

  // Without configured quota -> configuredQuotaBytes & availableBytes MUST stay null
  const noQuota = computeStorageUsageSummary(rows, null);
  assert.equal(noQuota.totalStoredImages, 3);
  assert.equal(noQuota.originalCount, 1);
  assert.equal(noQuota.watermarkCount, 1);
  assert.equal(noQuota.avatarCount, 1);
  assert.equal(noQuota.plaintextBytesTotal, 150000);
  assert.equal(noQuota.previewBytes, 12008);
  assert.equal(noQuota.encryptedBytesTotal, 162032);
  assert.equal(noQuota.encryptionOverheadBytes, 24);
  assert.equal(noQuota.configuredQuotaBytes, null);
  assert.equal(noQuota.availableBytes, null);

  // With explicit configured quota -> computes exact remaining bytes
  const withQuota = computeStorageUsageSummary(rows, 500000);
  assert.equal(withQuota.configuredQuotaBytes, 500000);
  assert.equal(withQuota.availableBytes, 500000 - 162032);

  // Runtime Vercel 4 MB upload ceiling check
  assert.equal(
    validateCloudUploadConstraints({
      detectedFormat: 'jpeg',
      byteSize: 4 * 1024 * 1024 + 1,
      purpose: 'original',
      maxFileBytes: 4 * 1024 * 1024,
    }).code,
    'FILE_TOO_LARGE'
  );
  assert.equal(
    validateCloudUploadConstraints({
      detectedFormat: 'jpeg',
      byteSize: 3 * 1024 * 1024,
      purpose: 'original',
      maxFileBytes: 4 * 1024 * 1024,
    }).allowed,
    true
  );
});

test('Phase 2 Vercel Cron schedule & incremental Drizzle migration stay non-destructive and plan-compatible', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  const vercelJson = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8')) as {
    crons?: Array<{ path: string; schedule: string }>;
  };
  assert.ok(Array.isArray(vercelJson.crons) && vercelJson.crons.length === 1);
  assert.equal(vercelJson.crons[0].path, '/api/cron/cleanup-storage');
  // Daily cron (compatible with Vercel Hobby + Pro + Enterprise)
  assert.equal(vercelJson.crons[0].schedule, '0 3 * * *');

  // Verify incremental Phase 2 migration touches only media_assets additively and never drops tables
  const drizzleDir = path.resolve(process.cwd(), 'drizzle');
  const migrationFiles = fs.readdirSync(drizzleDir).filter((f) => f.endsWith('.sql')).sort();
  assert.ok(migrationFiles.some((f) => f.startsWith('0000_')));
  assert.ok(migrationFiles.some((f) => f.startsWith('0001_')));
  const m1 = migrationFiles.find((f) => f.startsWith('0001_'));
  assert.ok(m1, 'Expected incremental 0001 migration SQL');
  const m1Sql = fs.readFileSync(path.join(drizzleDir, m1!), 'utf8');
  assert.ok(
    m1Sql.includes(
      'CONSTRAINT "user_profiles_avatar_asset_owner_fk" FOREIGN KEY ("avatar_asset_id","user_id") REFERENCES "public"."media_assets"("id","owner_id") ON DELETE restrict'
    ),
    'Composite FK (avatar_asset_id, user_id) must use ON DELETE restrict, never ON DELETE set null'
  );
  assert.equal(/\bDROP\s+TABLE\b/i.test(m1Sql), false);

  const m2 = migrationFiles.find((f) => f.startsWith('0002_'));
  assert.ok(m2, 'Expected incremental 0002 migration SQL');
  const m2Sql = fs.readFileSync(path.join(drizzleDir, m2!), 'utf8');
  assert.ok(m2Sql.includes('ALTER TABLE "media_assets" ADD COLUMN "wrapped_dek"'));
  assert.ok(m2Sql.includes('ALTER TABLE "media_assets" ADD COLUMN "storage_mode"'));
  assert.equal(/\bDROP\s+TABLE\b/i.test(m2Sql), false);
});



