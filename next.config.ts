import type { NextConfig } from 'next';
import { buildSiteConfig } from './src/lib/config';

const buildConfig = buildSiteConfig(process.env);

const commonSecurityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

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

const nextConfig: NextConfig = {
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
      '/reset-password',
      '/dashboard',
      '/profile',
      '/settings',
      '/settings/security',
      '/projects',
      '/images',
      '/favorites',
      '/history',
      '/es/sign-in',
      '/es/sign-up',
      '/es/forgot-password',
      '/es/reset-password',
      '/es/dashboard',
      '/es/profile',
      '/es/settings',
      '/es/settings/security',
      '/es/projects',
      '/es/images',
      '/es/favorites',
      '/es/history',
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
          { key: 'Referrer-Policy', value: 'origin' },
          noIndexHeader,
        ],
      },
      {
        source: '/api/:path*',
        headers: privateNoStoreHeaders,
      },
      ...privatePageRoutes.map((source) => ({
        source,
        headers: privateNoStoreHeaders,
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
        source: '/wasm/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
    ];
  },
};

export default nextConfig;
