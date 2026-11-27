import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const outDir = path.join(root, 'public', 'wasm');
fs.mkdirSync(outDir, { recursive: true });

const filesToCopy = [
  {
    src: path.join(root, 'node_modules', 'libheif-js', 'libheif-wasm', 'libheif.js'),
    dest: path.join(outDir, 'libheif.js'),
  },
  {
    src: path.join(root, 'node_modules', 'libheif-js', 'libheif-wasm', 'libheif.wasm'),
    dest: path.join(outDir, 'libheif.wasm'),
  },
  {
    src: path.join(root, 'node_modules', '@jsquash', 'avif', 'codec', 'enc', 'avif_enc.js'),
    dest: path.join(outDir, 'avif_enc.js'),
  },
  {
    src: path.join(root, 'node_modules', '@jsquash', 'avif', 'codec', 'enc', 'avif_enc.wasm'),
    dest: path.join(outDir, 'avif_enc.wasm'),
  },
  {
    src: path.join(root, 'node_modules', '@jsquash', 'avif', 'codec', 'dec', 'avif_dec.js'),
    dest: path.join(outDir, 'avif_dec.js'),
  },
  {
    src: path.join(root, 'node_modules', '@jsquash', 'avif', 'codec', 'dec', 'avif_dec.wasm'),
    dest: path.join(outDir, 'avif_dec.wasm'),
  },
];

for (const { src, dest } of filesToCopy) {
  if (!fs.existsSync(src)) {
    throw new Error(`Missing required codec asset: ${src}`);
  }
  fs.copyFileSync(src, dest);
}

console.log(`Synced ${filesToCopy.length} self-hosted WASM codec assets into public/wasm/`);
