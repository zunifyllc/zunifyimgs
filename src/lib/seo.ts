import type { Metadata } from 'next';
import { siteConfig } from './config';
import { localePath, type Locale } from './i18n/types';

export function buildAbsoluteUrl(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${siteConfig.canonicalOrigin}${clean === '/' ? '' : clean}`;
}

export function buildPageMetadata(params: {
  locale: Locale;
  pathWithoutLocale: string;
  title: string;
  description: string;
  indexable?: boolean;
  type?: 'website' | 'article';
}): Metadata {
  const { locale, pathWithoutLocale, title, description, indexable = true, type = 'website' } = params;
  const enUrl = buildAbsoluteUrl(localePath('en', pathWithoutLocale));
  const esUrl = buildAbsoluteUrl(localePath('es', pathWithoutLocale));
  const canonicalUrl = locale === 'en' ? enUrl : esUrl;
  const shouldIndex = indexable && siteConfig.allowIndexing;

  const formattedTitle = title.includes(siteConfig.brandName)
    ? { absolute: title }
    : title;

  return {
    title: formattedTitle,
    description,
    alternates: {
      canonical: canonicalUrl,
      languages: {
        en: enUrl,
        es: esUrl,
        'x-default': enUrl,
      },
    },
    robots: shouldIndex
      ? { index: true, follow: true }
      : { index: false, follow: false },
    openGraph: {
      type,
      siteName: siteConfig.brandName,
      locale: locale === 'es' ? 'es_ES' : 'en_US',
      alternateLocale: locale === 'es' ? ['en_US'] : ['es_ES'],
      url: canonicalUrl,
      title,
      description,
      images: [
        {
          url: buildAbsoluteUrl('/og-image.png'),
          width: 1200,
          height: 630,
          alt: `${siteConfig.brandName} — ${siteConfig.descriptor}`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [buildAbsoluteUrl('/og-image.png')],
    },
    verification: siteConfig.googleSiteVerification
      ? { google: siteConfig.googleSiteVerification }
      : undefined,
  };
}

export function buildWebApplicationJsonLd(locale: Locale) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: siteConfig.brandName,
    alternateName: `${siteConfig.brandName} — ${siteConfig.descriptor}`,
    url: buildAbsoluteUrl(localePath(locale, '/')),
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'All',
    inLanguage: locale,
    publisher: {
      '@type': 'Organization',
      name: siteConfig.publisher,
      email: siteConfig.supportEmail,
    },
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };
}

export function buildToolJsonLd(params: {
  locale: Locale;
  slug: string;
  name: string;
  description: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: `${params.name} — ${siteConfig.brandName}`,
    description: params.description,
    url: buildAbsoluteUrl(localePath(params.locale, `/tools/${params.slug}`)),
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Web Browser',
    inLanguage: params.locale,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
    publisher: {
      '@type': 'Organization',
      name: siteConfig.publisher,
    },
  };
}

export function buildGuideJsonLd(params: {
  locale: Locale;
  slug: string;
  title: string;
  description: string;
  dateModified: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: params.title,
    description: params.description,
    inLanguage: params.locale,
    datePublished: params.dateModified,
    dateModified: params.dateModified,
    mainEntityOfPage: buildAbsoluteUrl(localePath(params.locale, `/guides/${params.slug}`)),
    author: {
      '@type': 'Organization',
      name: siteConfig.publisher,
    },
    publisher: {
      '@type': 'Organization',
      name: siteConfig.publisher,
    },
  };
}
