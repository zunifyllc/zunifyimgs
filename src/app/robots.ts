import type { MetadataRoute } from 'next';
import { siteConfig } from '@/lib/config';

export default function robots(): MetadataRoute.Robots {
  if (!siteConfig.allowIndexing) {
    return {
      rules: {
        userAgent: '*',
        disallow: '/',
      },
      sitemap: `${siteConfig.canonicalOrigin}/sitemap.xml`,
    };
  }

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/api/',
        '/ad-frame',
        '/sign-in',
        '/sign-up',
        '/forgot-password',
        '/reset-password',
        '/dashboard',
        '/profile',
        '/settings',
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
        '/es/projects',
        '/es/images',
        '/es/favorites',
        '/es/history',
      ],
    },
    sitemap: `${siteConfig.canonicalOrigin}/sitemap.xml`,
  };
}
