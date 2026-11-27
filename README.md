# ZunifyImage — All-in-One Image Tools

Privacy-first, bilingual (English & Spanish `/es/`) local in-browser image tools published by **Zunify LLC** (`zunifytechllc@gmail.com`).  
Production origin: `https://zunifyimage.zunify.site` (repository: `zunify-image`).

## Architecture & Stack

- **Framework**: Next.js 16 (App Router) + React 19 + strict TypeScript + Tailwind CSS v4 + Zod
- **Package Manager & Lockfile**: Bun (`bun.lock`, verified with `bun install --frozen-lockfile`)
- **Self-Hosted Local Codecs & Processing Libraries** (synced automatically into `public/wasm/` by `scripts/sync-wasm.mjs` during `dev` and `build`):
  - `libheif-js` — local HEIC/HEIF decoding (`/wasm/libheif.js` + `/wasm/libheif.wasm`)
  - `@jsquash/avif` — local AVIF encoding & fallback decoding (`/wasm/avif_enc.wasm` + `/wasm/avif_dec.wasm`)
  - `upng-js` — PNG palette quantization (16–256 colors) and lossless PNG encoding
  - `exifr` — local EXIF, GPS, IPTC, and XMP metadata inspection and post-export verification
  - `jszip` — local ZIP packaging for batch exports
- **Zero Server Storage / Zero Backend Infrastructure**: No file upload endpoint, account system, database, Neon, Uploadthing, or AI API key is used.

## Clean Checkout Commands

A fresh checkout installs, builds, starts, and runs all 58 image tools with **zero `.env` variables configured**:

```bash
bun install --frozen-lockfile
bun run typecheck   # tsc --noEmit (strict TypeScript)
bun run lint        # eslint . (Next.js 16 flat config)
bun run test        # node:test pure-logic unit suite via tsx
bun run build       # node scripts/sync-wasm.mjs && next build
bun run start       # next start --hostname 0.0.0.0 --port ${PORT:-3000}
```

Local development server:

```bash
bun run dev         # syncs WASM assets + starts Next.js dev server on http://localhost:3000
```

## Project-Specific Environment Configuration

See `.env.example` for the complete contract (managed via `src/lib/config.ts`):

| Variable | Local / AI Studio Default | Vercel Preview | Intended Vercel Production |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `https://zunifyimage.zunify.site` | `https://zunifyimage.zunify.site` | `https://zunifyimage.zunify.site` |
| `NEXT_PUBLIC_ALLOW_INDEXING` | `false` | Forced `false` when `VERCEL_ENV=preview` | `true` |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | blank (`null`) | blank (`null`) | Optional ZunifyImage-specific Search Console token |
| `NEXT_PUBLIC_ANALYTICS_ID` | blank (`null`) | blank (`null`) | Optional measurement ID (blank until configured) |
| `NEXT_PUBLIC_ADSTERRA_ENABLED` | `false` | `false` | `false` until post-launch Adsterra approval |
| `NEXT_PUBLIC_ADSTERRA_SCRIPT_HOST` / `NEXT_PUBLIC_ADSTERRA_UNIT_*` | blank | blank | Unconfigured until post-launch Adsterra phase |

## GitHub & Vercel Deployment

1. Push the verified repository to GitHub (`zunify-image`) with `package.json`, `bun.lock`, `.env.example`, `scripts/sync-wasm.mjs`, `src/`, `public/`, and `tests/`.
2. Create an independent Vercel project named `zunify-image` linked to the `zunify-image` GitHub repository:
   - **Framework Preset**: Next.js
   - **Install Command**: `bun install --frozen-lockfile`
   - **Build Command**: `bun run build`
   - **Output Directory**: `.next`
3. Configure Production environment variables in Vercel (`NEXT_PUBLIC_SITE_URL=https://zunifyimage.zunify.site`, `NEXT_PUBLIC_ALLOW_INDEXING=true`, `NEXT_PUBLIC_ADSTERRA_ENABLED=false`). Leave Preview indexing disabled (`VERCEL_ENV=preview` automatically enforces `noindex, nofollow` in both HTTP headers and HTML).
4. Attach custom domain `zunifyimage.zunify.site` via Vercel DNS records and verify HTTPS, `/robots.txt`, `/sitemap.xml`, `/wasm/libheif.wasm`, `/wasm/avif_enc.wasm`, and HTTP `404` on unknown routes.

© 2026 ZunifyImage. | Develop By Naira Mustafa & M. Umar Efandi | Powered By Zunify LLC
