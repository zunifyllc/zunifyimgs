import { siteConfig } from '@/lib/config';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { localePath, type Locale } from '@/lib/i18n/types';
import { getLocalizedGuides } from '@/lib/guides/content';

interface SiteFooterProps {
  locale: Locale;
}

const POPULAR_SLUGS = [
  'image-converter',
  'image-compressor',
  'resize-image',
  'crop-image',
  'heic-to-jpg',
  'remove-metadata',
] as const;

export function SiteFooter({ locale }: SiteFooterProps) {
  const dict = getDictionary(locale);
  const guides = getLocalizedGuides(locale).slice(0, 4);

  const popularLabels: Record<(typeof POPULAR_SLUGS)[number], { en: string; es: string }> = {
    'image-converter': { en: 'Image Converter', es: 'Conversor de Imágenes' },
    'image-compressor': { en: 'Image Compressor', es: 'Compresor de Imágenes' },
    'resize-image': { en: 'Resize Image', es: 'Redimensionar Imagen' },
    'crop-image': { en: 'Crop Image', es: 'Recortar Imagen' },
    'heic-to-jpg': { en: 'HEIC to JPG', es: 'HEIC a JPG' },
    'remove-metadata': { en: 'Remove Metadata', es: 'Eliminar Metadatos' },
  };

  return (
    <footer className="mt-16 border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="space-y-3">
            <a
              href={localePath(locale, '/')}
              className="inline-flex items-center gap-2 text-base font-bold text-slate-950 dark:text-white"
            >
              <span
                aria-hidden="true"
                className="flex h-6 w-6 items-center justify-center rounded bg-sky-600 text-xs font-extrabold text-white dark:bg-sky-500 dark:text-slate-950"
              >
                Z
              </span>
              <span>ZunifyImage</span>
            </a>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {dict.footer.privacyNote}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              <a
                href={`mailto:${siteConfig.supportEmail}`}
                className="underline decoration-slate-300 underline-offset-4 hover:text-sky-700 dark:decoration-slate-700 dark:hover:text-sky-400"
              >
                {siteConfig.supportEmail}
              </a>
            </p>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {dict.footer.toolsHeading}
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
              {POPULAR_SLUGS.map((slug) => (
                <li key={slug}>
                  {/* Native <a> guarantees clean full-document navigation into isolated tool workspaces */}
                  <a
                    href={localePath(locale, `/tools/${slug}`)}
                    className="hover:text-sky-700 dark:hover:text-sky-400"
                  >
                    {popularLabels[slug][locale]}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {dict.footer.guidesHeading}
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
              {guides.map((guide) => (
                <li key={guide.slug}>
                  <a
                    href={localePath(locale, `/guides/${guide.slug}`)}
                    className="hover:text-sky-700 dark:hover:text-sky-400"
                  >
                    {guide.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {dict.footer.companyHeading}
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <a href={localePath(locale, '/about')} className="hover:text-sky-700 dark:hover:text-sky-400">
                  {dict.nav.about}
                </a>
              </li>
              <li>
                <a href={localePath(locale, '/contact')} className="hover:text-sky-700 dark:hover:text-sky-400">
                  {dict.nav.contact}
                </a>
              </li>
              <li>
                <a href={localePath(locale, '/privacy')} className="hover:text-sky-700 dark:hover:text-sky-400">
                  {dict.nav.privacy}
                </a>
              </li>
              <li>
                <a href={localePath(locale, '/terms')} className="hover:text-sky-700 dark:hover:text-sky-400">
                  {dict.nav.terms}
                </a>
              </li>
              <li>
                <a href={localePath(locale, '/cookies')} className="hover:text-sky-700 dark:hover:text-sky-400">
                  {dict.nav.cookies}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-slate-200 pt-6 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
          <p>{siteConfig.footerCredit}</p>
        </div>
      </div>
    </footer>
  );
}
