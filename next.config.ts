import type { NextConfig } from 'next';
import { buildSiteConfig } from './src/lib/config';

const buildConfig = buildSiteConfig(process.env);

const commonSecurityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

// Strict CSP for all clean image workspace documents:
// Blocks external ad/tracking scripts and third-party frames while allowing local WASM/workers/blobs.
// React 19 dev mode requires 'unsafe-eval' for callstack reconstruction; production never includes it.
const isDevRuntime = process.env.NODE_ENV !== 'production';
const workspaceCsp = [
  "default-src 'self'",
  isDevRuntime
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval'"
    : "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "connect-src 'self' blob: data:",
  "worker-src 'self' blob:",
  "frame-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const noIndexHeader = { key: 'X-Robots-Tag', value: 'noindex, nofollow' };

const appUrlHost = (() => {
  try {
    return process.env.APP_URL ? new URL(process.env.APP_URL).hostname : null;
  } catch {
    return null;
  }
})();

const privateNoStoreHeaders = [
  ...commonSecurityHeaders,
  noIndexHeader,
  { key: 'Cache-Control', value: 'private, no-store, max-age=0, must-revalidate' },
];

const privateAppPageHeaders = [
  ...privateNoStoreHeaders,
  { key: 'Content-Security-Policy', value: workspaceCsp },
];

const nextConfig: NextConfig = {
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  poweredByHeader: false,
  reactStrictMode: true,
  allowedDevOrigins: [
    'localhost',
    '127.0.0.1',
    '*.run.app',
    '*.googleusercontent.com',
    '*.usercontent.goog',
    ...(appUrlHost ? [appUrlHost] : []),
  ],
  images: {
    unoptimized: true,
  },
  async headers() {
    const globalHeaders = buildConfig.allowIndexing
      ? commonSecurityHeaders
      : [...commonSecurityHeaders, noIndexHeader];

    const privatePageRoutes = [
      '/sign-in',
      '/sign-up',
      '/forgot-password',
      '/projects',
      '/images',
      '/es/sign-in',
      '/es/sign-up',
      '/es/forgot-password',
      '/es/projects',
      '/es/images',
    ];

    return [
      {
        source: '/:path*',
        headers: globalHeaders,
      },
      {
        source: '/ad-frame',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          noIndexHeader,
        ],
      },
      {
        source: '/api/:path*',
        headers: privateNoStoreHeaders,
      },
      ...privatePageRoutes.map((source) => ({
        source,
        headers: privateAppPageHeaders,
      })),
      {
        source: '/cookies',
        headers: [...commonSecurityHeaders, noIndexHeader],
      },
      {
        source: '/es/cookies',
        headers: [...commonSecurityHeaders, noIndexHeader],
      },
      {
        source: '/tools/:slug',
        headers: [
          ...globalHeaders,
          { key: 'Content-Security-Policy', value: workspaceCsp },
        ],
      },
      {
        source: '/es/tools/:slug',
        headers: [
          ...globalHeaders,
          { key: 'Content-Security-Policy', value: workspaceCsp },
        ],
      },
      {
        source: '/wasm/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
    ];
  },
};

export default nextConfig;
