import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const fixturesDir = path.join(process.cwd(), 'tests', 'fixtures');
fs.mkdirSync(fixturesDir, { recursive: true });

function runConvert(args) {
  execFileSync('convert', args, { stdio: 'inherit' });
}

/**
 * Builds a minimal valid EXIF APP1 segment (little-endian TIFF) containing:
 * - Make ("ZunifyTestCam")
 * - Model ("ZCam-01")
 * - Orientation (uint16 = orientation)
 * - GPS IFD with North 37°46'30" and West 122°25'10"
 */
function buildExifApp1Segment(orientation) {
  const chunks = [];
  const header = Buffer.from('Exif\0\0', 'ascii');
  // TIFF header (LE): II, 0x002A, offset to IFD0 = 8
  const tiff = Buffer.alloc(512);
  let cursor = 0;

  tiff.write('II', 0, 'ascii');
  tiff.writeUInt16LE(42, 2);
  tiff.writeUInt32LE(8, 4);

  // IFD0 starts at offset 8 with 4 entries: Make (0x010F), Model (0x0110), Orientation (0x0112), GPSInfoIFDPointer (0x8825)
  const ifd0Offset = 8;
  const entryCount = 4;
  tiff.writeUInt16LE(entryCount, ifd0Offset);
  let entryPos = ifd0Offset + 2;
  let dataPos = ifd0Offset + 2 + entryCount * 12 + 4; // after entries + next IFD (0)

  const writeAsciiEntry = (tag, str) => {
    const buf = Buffer.from(`${str}\0`, 'ascii');
    tiff.writeUInt16LE(tag, entryPos);
    tiff.writeUInt16LE(2, entryPos + 2); // ASCII
    tiff.writeUInt32LE(buf.length, entryPos + 4);
    tiff.writeUInt32LE(dataPos, entryPos + 8);
    buf.copy(tiff, dataPos);
    dataPos += buf.length + (buf.length % 2);
    entryPos += 12;
  };

  writeAsciiEntry(0x010f, 'ZunifyTestCam');
  writeAsciiEntry(0x0110, 'ZCam-01');

  // Orientation (SHORT = 3)
  tiff.writeUInt16LE(0x0112, entryPos);
  tiff.writeUInt16LE(3, entryPos + 2);
  tiff.writeUInt32LE(1, entryPos + 4);
  tiff.writeUInt16LE(orientation, entryPos + 8);
  entryPos += 12;

  // GPS IFD will start at dataPos
  const gpsIfdOffset = dataPos;
  tiff.writeUInt16LE(0x8825, entryPos);
  tiff.writeUInt16LE(4, entryPos + 2); // LONG
  tiff.writeUInt32LE(1, entryPos + 4);
  tiff.writeUInt32LE(gpsIfdOffset, entryPos + 8);
  entryPos += 12;
  tiff.writeUInt32LE(0, entryPos); // next IFD = 0

  // GPS IFD: 4 entries (GPSLatitudeRef, GPSLatitude, GPSLongitudeRef, GPSLongitude)
  const gpsCount = 4;
  tiff.writeUInt16LE(gpsCount, gpsIfdOffset);
  let gpsEntry = gpsIfdOffset + 2;
  let gpsData = gpsIfdOffset + 2 + gpsCount * 12 + 4;

  // 0x0001 GPSLatitudeRef = "N\0" (inline)
  tiff.writeUInt16LE(0x0001, gpsEntry);
  tiff.writeUInt16LE(2, gpsEntry + 2);
  tiff.writeUInt32LE(2, gpsEntry + 4);
  tiff.write('N\0', gpsEntry + 8, 'ascii');
  gpsEntry += 12;

  // 0x0002 GPSLatitude = 3 RATIONALs (37/1, 46/1, 30/1)
  tiff.writeUInt16LE(0x0002, gpsEntry);
  tiff.writeUInt16LE(5, gpsEntry + 2);
  tiff.writeUInt32LE(3, gpsEntry + 4);
  tiff.writeUInt32LE(gpsData, gpsEntry + 8);
  for (const [n, d] of [[37, 1], [46, 1], [30, 1]]) {
    tiff.writeUInt32LE(n, gpsData);
    tiff.writeUInt32LE(d, gpsData + 4);
    gpsData += 8;
  }
  gpsEntry += 12;

  // 0x0003 GPSLongitudeRef = "W\0"
  tiff.writeUInt16LE(0x0003, gpsEntry);
  tiff.writeUInt16LE(2, gpsEntry + 2);
  tiff.writeUInt32LE(2, gpsEntry + 4);
  tiff.write('W\0', gpsEntry + 8, 'ascii');
  gpsEntry += 12;

  // 0x0004 GPSLongitude = 3 RATIONALs (122/1, 25/1, 10/1)
  tiff.writeUInt16LE(0x0004, gpsEntry);
  tiff.writeUInt16LE(5, gpsEntry + 2);
  tiff.writeUInt32LE(3, gpsEntry + 4);
  tiff.writeUInt32LE(gpsData, gpsEntry + 8);
  for (const [n, d] of [[122, 1], [25, 1], [10, 1]]) {
    tiff.writeUInt32LE(n, gpsData);
    tiff.writeUInt32LE(d, gpsData + 4);
    gpsData += 8;
  }
  gpsEntry += 12;
  tiff.writeUInt32LE(0, gpsEntry);

  cursor = gpsData;
  const payload = Buffer.concat([header, tiff.subarray(0, cursor)]);
  const marker = Buffer.alloc(4);
  marker[0] = 0xff;
  marker[1] = 0xe1; // APP1
  marker.writeUInt16BE(payload.length + 2, 2);
  chunks.push(marker, payload);
  return Buffer.concat(chunks);
}

function injectExifIntoJpeg(jpegPath, outPath, orientation) {
  const raw = fs.readFileSync(jpegPath);
  if (raw[0] !== 0xff || raw[1] !== 0xd8) {
    throw new Error('Expected JPEG SOI');
  }
  const app1 = buildExifApp1Segment(orientation);
  const combined = Buffer.concat([raw.subarray(0, 2), app1, raw.subarray(2)]);
  fs.writeFileSync(outPath, combined);
}

// 1. Raw landscape 600x400 with RED left strip -> EXIF Orientation=6 makes it 400x600 portrait with RED top strip!
const rawRotBase = path.join(fixturesDir, '_rot_base.jpg');
runConvert([
  '-size', '600x400',
  'xc:#1E3A8A',
  '-fill', '#DC2626',
  '-draw', 'rectangle 0,0 140,400',
  '-quality', '92',
  rawRotBase,
]);
injectExifIntoJpeg(rawRotBase, path.join(fixturesDir, 'exif-rotated-gps.jpg'), 6);
fs.unlinkSync(rawRotBase);

// 2. Transparent PNG (400x300, transparent border, solid cobalt center)
runConvert([
  '-size', '400x300',
  'xc:none',
  '-fill', '#0284C7',
  '-draw', 'roundrectangle 80,60 320,240 24,24',
  'PNG32:' + path.join(fixturesDir, 'transparent.png'),
]);

// 3. Genuine HEIC photo (640x480) via ImageMagick libheif encoder
runConvert([
  '-size', '640x480',
  'gradient:#0F172A-#38BDF8',
  '-fill', '#F59E0B',
  '-draw', 'circle 320,240 320,140',
  'HEIC:' + path.join(fixturesDir, 'genuine-photo.heic'),
]);

// 4. Genuine AVIF image (640x480)
runConvert([
  '-size', '640x480',
  'gradient:#064E3B-#34D399',
  '-fill', '#FFFFFF',
  '-draw', 'rectangle 160,140 480,340',
  'AVIF:' + path.join(fixturesDir, 'sample.avif'),
]);

// 5. Animated GIF (3 frames)
const f1 = path.join(fixturesDir, '_gif1.png');
const f2 = path.join(fixturesDir, '_gif2.png');
const f3 = path.join(fixturesDir, '_gif3.png');
runConvert(['-size', '240x180', 'xc:#0284C7', '-fill', '#FFFFFF', '-draw', 'circle 60,90 90,90', f1]);
runConvert(['-size', '240x180', 'xc:#0369A1', '-fill', '#FFFFFF', '-draw', 'circle 120,90 150,90', f2]);
runConvert(['-size', '240x180', 'xc:#075985', '-fill', '#FFFFFF', '-draw', 'circle 180,90 210,90', f3]);
runConvert(['-delay', '20', f1, f2, f3, '-loop', '0', path.join(fixturesDir, 'animated.gif')]);
fs.unlinkSync(f1);
fs.unlinkSync(f2);
fs.unlinkSync(f3);

// 6. BMP sample (320x240)
runConvert(['-size', '320x240', 'gradient:#1E293B-#0EA5E9', 'BMP3:' + path.join(fixturesDir, 'sample.bmp')]);

// 7. Small JPEG (< 20 KB) for already-under-target test
runConvert(['-size', '400x300', 'gradient:#E2E8F0-#94A3B8', '-quality', '70', path.join(fixturesDir, 'small-under-100kb.jpg')]);

// 8. Large detailed photo JPEG (> 400 KB) for real measured compression savings
runConvert([
  '-size', '1600x1200',
  'plasma:fractal',
  '-modulate', '100,120,100',
  '-quality', '96',
  path.join(fixturesDir, 'large-photo.jpg'),
]);

// 9. Portrait 600x900 with 4 distinct quadrant colors for exact mobile crop verification
runConvert([
  '-size', '600x900',
  'xc:#DC2626',
  '-fill', '#16A34A', '-draw', 'rectangle 300,0 600,450',
  '-fill', '#2563EB', '-draw', 'rectangle 0,450 300,900',
  '-fill', '#EAB308', '-draw', 'rectangle 300,450 600,900',
  '-quality', '92',
  path.join(fixturesDir, 'portrait.jpg'),
]);

// 10. Transparent watermark PNG
runConvert([
  '-size', '160x80',
  'xc:none',
  '-fill', '#00FFFF',
  '-draw', 'roundrectangle 8,8 152,72 12,12',
  'PNG32:' + path.join(fixturesDir, 'watermark-logo.png'),
]);

// 11. Safe SVG & Unsafe SVG
fs.writeFileSync(
  path.join(fixturesDir, 'safe.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect width="400" height="300" rx="20" fill="#0284C7"/><circle cx="200" cy="150" r="80" fill="#FFFFFF"/></svg>`
);
fs.writeFileSync(
  path.join(fixturesDir, 'unsafe.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><script>alert(1)</script><image href="https://evil.example/a.png" width="100" height="100"/></svg>`
);

// 12. Corrupt JPEG & zero-byte file
fs.writeFileSync(path.join(fixturesDir, 'corrupt.jpg'), Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x05, 0xde, 0xad]));
fs.writeFileSync(path.join(fixturesDir, 'empty.jpg'), Buffer.alloc(0));

const files = fs.readdirSync(fixturesDir).sort();
for (const f of files) {
  const stat = fs.statSync(path.join(fixturesDir, f));
  console.log(`${f.padEnd(26)} ${String(stat.size).padStart(9)} bytes`);
}
