import type { MetadataRoute } from 'next';
import { buildAbsoluteUrl } from '@/lib/seo';
import { localePath, SUPPORTED_LOCALES } from '@/lib/i18n/types';
import { TOOL_REGISTRY } from '@/lib/tools/registry';
import { GUIDES } from '@/lib/guides/content';

export const revalidate = 3600;

const RELEASE_LAST_MOD = new Date('2026-12-22T00:00:00.000Z');

export default function sitemap(): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [];

  const staticPaths = [
    { path: '/', priority: 1.0, changeFrequency: 'weekly' as const },
    { path: '/tools', priority: 0.9, changeFrequency: 'weekly' as const },
    { path: '/guides', priority: 0.85, changeFrequency: 'weekly' as const },
    { path: '/about', priority: 0.5, changeFrequency: 'monthly' as const },
    { path: '/contact', priority: 0.5, changeFrequency: 'monthly' as const },
    { path: '/privacy', priority: 0.4, changeFrequency: 'monthly' as const },
    { path: '/terms', priority: 0.4, changeFrequency: 'monthly' as const },
  ];

  const pushBilingual = (
    pathWithoutLocale: string,
    priority: number,
    changeFrequency: 'weekly' | 'monthly',
    lastModified?: Date
  ) => {
    const enUrl = buildAbsoluteUrl(localePath('en', pathWithoutLocale));
    const esUrl = buildAbsoluteUrl(localePath('es', pathWithoutLocale));
    for (const locale of SUPPORTED_LOCALES) {
      entries.push({
        url: locale === 'en' ? enUrl : esUrl,
        ...(lastModified ? { lastModified } : {}),
        changeFrequency,
        priority,
        alternates: {
          languages: {
            en: enUrl,
            es: esUrl,
            'x-default': enUrl,
          },
        },
      });
    }
  };

  for (const item of staticPaths) {
    pushBilingual(item.path, item.priority, item.changeFrequency, RELEASE_LAST_MOD);
  }

  for (const tool of TOOL_REGISTRY) {
    if (!tool.indexable) continue;
    pushBilingual(`/tools/${tool.slug}`, 0.8, 'weekly', RELEASE_LAST_MOD);
  }

  for (const guide of GUIDES) {
    pushBilingual(`/guides/${guide.slug}`, 0.75, 'monthly', new Date(guide.updatedAt));
  }

  return entries;
}
