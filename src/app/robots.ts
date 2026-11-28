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
      ],
    },
    sitemap: `${siteConfig.canonicalOrigin}/sitemap.xml`,
  };
}
