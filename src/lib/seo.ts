import type { Metadata } from 'next';
import { siteConfig } from './config';
import { localePath, type Locale } from './i18n/types';
import { localizeTool, TOOL_REGISTRY } from './tools/registry';

export function buildAbsoluteUrl(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${siteConfig.canonicalOrigin}${clean === '/' ? '' : clean}`;
}

export function buildDynamicOgImageUrl(params: {
  title: string;
  badge?: string;
  locale: Locale;
}): string {
  const qs = new URLSearchParams({
    title: params.title.slice(0, 90),
    locale: params.locale,
  });
  if (params.badge) {
    qs.set('badge', params.badge.slice(0, 40));
  }
  return buildAbsoluteUrl(`/og?${qs.toString()}`);
}

const DEFAULT_KEYWORDS_EN = [
  'free online image converter',
  'private image compressor',
  'browser image editor',
  'no upload image tools',
  'jpg to png',
  'heic to jpg',
  'webp converter',
  'avif to jpg',
  'avif converter',
  'compress image to 50kb',
  'compress image under 100kb',
  'compress image for whatsapp',
  'passport photo resizer online',
  'discord pfp resizer',
  'shopify product image optimizer',
  'instagram carousel crop',
  'batch image compressor',
  'remove exif metadata',
  'ZunifyImage',
];

const DEFAULT_KEYWORDS_ES = [
  'convertidor de imágenes gratis',
  'compresor de imágenes privado',
  'editor de fotos en navegador',
  'sin subir archivos',
  'jpg a png',
  'heic a jpg',
  'convertidor webp',
  'avif a jpg',
  'comprimir imagen a 50kb',
  'comprimir imagen a 100kb',
  'comprimir imagen para whatsapp',
  'redimensionar foto pasaporte',
  'optimizar fotos shopify',
  'eliminar metadatos exif',
  'ZunifyImage',
];

export function buildPageMetadata(params: {
  locale: Locale;
  pathWithoutLocale: string;
  title: string;
  description: string;
  indexable?: boolean;
  type?: 'website' | 'article';
  keywords?: string[];
  ogBadge?: string;
}): Metadata {
  const {
    locale,
    pathWithoutLocale,
    title,
    description,
    indexable = true,
    type = 'website',
    keywords,
    ogBadge,
  } = params;
  const enUrl = buildAbsoluteUrl(localePath('en', pathWithoutLocale));
  const esUrl = buildAbsoluteUrl(localePath('es', pathWithoutLocale));
  const canonicalUrl = locale === 'en' ? enUrl : esUrl;
  const shouldIndex = indexable && siteConfig.allowIndexing;

  const formattedTitle = title.includes(siteConfig.brandName)
    ? { absolute: title }
    : title;

  const ogImageUrl = buildDynamicOgImageUrl({
    title: title.replace(/\s*[—|]\s*ZunifyImage$/i, '').trim() || siteConfig.brandName,
    badge: ogBadge,
    locale,
  });

  return {
    title: formattedTitle,
    description,
    keywords: Array.from(new Set([...(keywords ?? []), ...(locale === 'es' ? DEFAULT_KEYWORDS_ES : DEFAULT_KEYWORDS_EN)])),
    alternates: {
      canonical: canonicalUrl,
      languages: {
        en: enUrl,
        es: esUrl,
        'x-default': enUrl,
      },
    },
    robots: shouldIndex
      ? {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            'max-image-preview': 'large',
            'max-snippet': -1,
            'max-video-preview': -1,
          },
        }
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
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${title} — ${siteConfig.brandName}`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImageUrl],
    },
    verification: siteConfig.googleSiteVerification
      ? { google: siteConfig.googleSiteVerification }
      : undefined,
  };
}

export function buildBreadcrumbJsonLd(items: Array<{ name: string; url: string }>) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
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
    browserRequirements: 'Requires JavaScript and WebAssembly support',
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

export function buildHomeJsonLdGraph(locale: Locale) {
  const homeUrl = buildAbsoluteUrl(localePath(locale, '/'));
  const toolsUrl = buildAbsoluteUrl(localePath(locale, '/tools'));
  const isEs = locale === 'es';

  const faqs = isEs
    ? [
        {
          q: '¿Mis imágenes se suben a algún servidor al usar las herramientas de ZunifyImage?',
          a: 'No. Todas las herramientas de conversión, compresión, recorte, redimensionado y edición funcionan 100% de forma local en tu navegador usando WebAssembly y Canvas. Tus archivos nunca salen de tu dispositivo.',
        },
        {
          q: '¿ZunifyImage es gratis y sin marcas de agua?',
          a: 'Sí. Más de 64 herramientas de imagen son completamente gratuitas, sin límites diarios artificiales y sin marcas de agua.',
        },
        {
          q: '¿Qué formatos de imagen admite ZunifyImage?',
          a: 'Admite JPEG, PNG, WebP, AVIF, HEIC/HEIF de iPhone, GIF, BMP y SVG para conversión, compresión, edición y limpieza de metadatos EXIF.',
        },
      ]
    : [
        {
          q: 'Are my images uploaded to a server when using ZunifyImage tools?',
          a: 'No. Every converter, compressor, resizer, cropper, and editor tool runs 100% locally in your browser using WebAssembly and Canvas—your files stay private on your device.',
        },
        {
          q: 'Is ZunifyImage free to use without watermarks?',
          a: 'Yes. All 64+ browser-based image tools are completely free with no watermarks and no required signup.',
        },
        {
          q: 'Which image formats does ZunifyImage support?',
          a: 'ZunifyImage supports JPEG, PNG, WebP, AVIF, iPhone HEIC/HEIF, GIF, BMP, and SVG for fast conversion, compression, resizing, cropping, and EXIF metadata removal.',
        },
      ];

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${siteConfig.canonicalOrigin}/#organization`,
        name: siteConfig.publisher,
        url: siteConfig.canonicalOrigin,
        logo: buildAbsoluteUrl('/og-image.png'),
        email: siteConfig.supportEmail,
      },
      {
        '@type': 'WebSite',
        '@id': `${siteConfig.canonicalOrigin}/#website`,
        name: siteConfig.brandName,
        url: homeUrl,
        inLanguage: locale,
        publisher: { '@id': `${siteConfig.canonicalOrigin}/#organization` },
        potentialAction: {
          '@type': 'SearchAction',
          target: `${toolsUrl}?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'WebApplication',
        name: siteConfig.brandName,
        alternateName: `${siteConfig.brandName} — ${siteConfig.descriptor}`,
        url: homeUrl,
        applicationCategory: 'MultimediaApplication',
        operatingSystem: 'All',
        inLanguage: locale,
        publisher: { '@id': `${siteConfig.canonicalOrigin}/#organization` },
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.a,
          },
        })),
      },
    ],
  };
}

export function buildToolsDirectoryJsonLd(locale: Locale) {
  const isEs = locale === 'es';
  const homeUrl = buildAbsoluteUrl(localePath(locale, '/'));
  const dirUrl = buildAbsoluteUrl(localePath(locale, '/tools'));
  const indexableTools = TOOL_REGISTRY.filter((t) => t.indexable).map((t) =>
    localizeTool(t, locale)
  );

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: isEs
          ? `Todas las Herramientas de Imagen — ${siteConfig.brandName}`
          : `All Free Online Image Tools — ${siteConfig.brandName}`,
        url: dirUrl,
        inLanguage: locale,
        isPartOf: { '@id': `${siteConfig.canonicalOrigin}/#website` },
      },
      buildBreadcrumbJsonLd([
        { name: isEs ? 'Inicio' : 'Home', url: homeUrl },
        { name: isEs ? 'Herramientas' : 'Tools', url: dirUrl },
      ]),
      {
        '@type': 'ItemList',
        numberOfItems: indexableTools.length,
        itemListElement: indexableTools.map((tool, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: tool.name,
          url: buildAbsoluteUrl(localePath(locale, `/tools/${tool.slug}`)),
        })),
      },
    ],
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

export function buildToolJsonLdGraph(params: {
  locale: Locale;
  slug: string;
  name: string;
  description: string;
  instructions: string;
  acceptedInputs: string[];
  outputLabel: string;
}) {
  const isEs = params.locale === 'es';
  const homeUrl = buildAbsoluteUrl(localePath(params.locale, '/'));
  const dirUrl = buildAbsoluteUrl(localePath(params.locale, '/tools'));
  const toolUrl = buildAbsoluteUrl(localePath(params.locale, `/tools/${params.slug}`));
  const inputsText = params.acceptedInputs.map((f) => f.toUpperCase()).join(', ');

  const faqs = isEs
    ? [
        {
          q: `¿Cómo usar ${params.name} gratis online?`,
          a: params.instructions,
        },
        {
          q: `¿Es seguro usar ${params.name} en ZunifyImage?`,
          a: 'Sí. El procesamiento se realiza 100% en tu navegador sin subir tus imágenes a servidores externos.',
        },
        {
          q: `¿Qué formatos admite ${params.name}?`,
          a: `Admite archivos ${inputsText} y genera salida en ${params.outputLabel}.`,
        },
      ]
    : [
        {
          q: `How do I use ${params.name} online for free?`,
          a: params.instructions,
        },
        {
          q: `Is ${params.name} on ZunifyImage private and safe?`,
          a: 'Yes. Processing runs 100% locally in your browser with zero server uploads, keeping your photos private.',
        },
        {
          q: `What file formats does ${params.name} support?`,
          a: `It accepts ${inputsText} inputs and outputs ${params.outputLabel}.`,
        },
      ];

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: `${params.name} — ${siteConfig.brandName}`,
        description: params.description,
        url: toolUrl,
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
      },
      buildBreadcrumbJsonLd([
        { name: isEs ? 'Inicio' : 'Home', url: homeUrl },
        { name: isEs ? 'Herramientas' : 'Tools', url: dirUrl },
        { name: params.name, url: toolUrl },
      ]),
      {
        '@type': 'HowTo',
        name: isEs ? `Cómo usar ${params.name}` : `How to use ${params.name}`,
        description: params.description,
        step: [
          {
            '@type': 'HowToStep',
            position: 1,
            name: isEs ? 'Selecciona tus imágenes' : 'Select your images',
            text: isEs
              ? `Elige o arrastra archivos (${inputsText}) en el área de trabajo de ${params.name}.`
              : `Drop or select your image files (${inputsText}) into the ${params.name} workspace.`,
          },
          {
            '@type': 'HowToStep',
            position: 2,
            name: isEs ? 'Ajusta y procesa localmente' : 'Configure and process locally',
            text: params.instructions,
          },
          {
            '@type': 'HowToStep',
            position: 3,
            name: isEs ? 'Descarga el resultado' : 'Download your result',
            text: isEs
              ? `Descarga tu imagen optimizada en formato ${params.outputLabel} al instante sin marcas de agua.`
              : `Download your processed ${params.outputLabel} file instantly with no watermarks.`,
          },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.a,
          },
        })),
      },
    ],
  };
}

export function buildGuideJsonLd(params: {
  locale: Locale;
  slug: string;
  title: string;
  description: string;
  dateModified: string;
}) {
  const isEs = params.locale === 'es';
  const homeUrl = buildAbsoluteUrl(localePath(params.locale, '/'));
  const guidesUrl = buildAbsoluteUrl(localePath(params.locale, '/guides'));
  const guideUrl = buildAbsoluteUrl(localePath(params.locale, `/guides/${params.slug}`));

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: params.title,
        description: params.description,
        inLanguage: params.locale,
        datePublished: params.dateModified,
        dateModified: params.dateModified,
        image: buildDynamicOgImageUrl({
          title: params.title,
          badge: isEs ? 'Guía de Imagen' : 'Image Guide',
          locale: params.locale,
        }),
        mainEntityOfPage: guideUrl,
        author: {
          '@type': 'Organization',
          name: siteConfig.publisher,
        },
        publisher: {
          '@type': 'Organization',
          name: siteConfig.publisher,
          logo: {
            '@type': 'ImageObject',
            url: buildAbsoluteUrl('/og-image.png'),
          },
        },
      },
      buildBreadcrumbJsonLd([
        { name: isEs ? 'Inicio' : 'Home', url: homeUrl },
        { name: isEs ? 'Guías' : 'Guides', url: guidesUrl },
        { name: params.title, url: guideUrl },
      ]),
    ],
  };
}

export function buildGuidesDirectoryJsonLd(
  locale: Locale,
  guides: Array<{ slug: string; title: string; summary: string }>,
) {
  const isEs = locale === 'es';
  const homeUrl = buildAbsoluteUrl(localePath(locale, '/'));
  const guidesUrl = buildAbsoluteUrl(localePath(locale, '/guides'));
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: isEs ? 'Guías de Imagen — ZunifyImage' : 'Image Guides — ZunifyImage',
        url: guidesUrl,
        inLanguage: locale,
      },
      buildBreadcrumbJsonLd([
        { name: isEs ? 'Inicio' : 'Home', url: homeUrl },
        { name: isEs ? 'Guías' : 'Guides', url: guidesUrl },
      ]),
      {
        '@type': 'ItemList',
        itemListElement: guides.map((g, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: g.title,
          description: g.summary,
          url: buildAbsoluteUrl(localePath(locale, `/guides/${g.slug}`)),
        })),
      },
    ],
  };
}

export function buildStaticPageJsonLd(params: {
  locale: Locale;
  pathWithoutLocale: '/about' | '/contact' | '/privacy' | '/terms';
  pageType: 'AboutPage' | 'ContactPage' | 'WebPage';
  name: string;
  description: string;
}) {
  const isEs = params.locale === 'es';
  const homeUrl = buildAbsoluteUrl(localePath(params.locale, '/'));
  const pageUrl = buildAbsoluteUrl(localePath(params.locale, params.pathWithoutLocale));

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': params.pageType,
        name: params.name,
        description: params.description,
        url: pageUrl,
        inLanguage: params.locale,
        isPartOf: { '@id': `${siteConfig.canonicalOrigin}/#website` },
        publisher: {
          '@type': 'Organization',
          name: siteConfig.publisher,
          email: siteConfig.supportEmail,
          logo: buildAbsoluteUrl('/og-image.png'),
        },
      },
      buildBreadcrumbJsonLd([
        { name: isEs ? 'Inicio' : 'Home', url: homeUrl },
        { name: params.name, url: pageUrl },
      ]),
    ],
  };
}
