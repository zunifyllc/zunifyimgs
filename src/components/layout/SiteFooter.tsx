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
    <footer className="glass-prism-footer mt-16">
      <div className="prism-spectrum-bar h-[2px] w-full opacity-80" aria-hidden="true" />
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="space-y-3">
            <a
              href={localePath(locale, '/')}
              className="inline-flex items-center gap-2 text-base font-bold text-slate-950 dark:text-white"
            >
              <svg
            width="30"
            height="30"
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
            className="h-7 w-7 shrink-0"
          >
            <defs>
              <linearGradient id="zif-top" x1="6" y1="6" x2="58" y2="6" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#EA3323" />
                <stop offset="50%" stopColor="#6E45D8" />
                <stop offset="100%" stopColor="#166BF2" />
              </linearGradient>
              <linearGradient id="zif-right" x1="58" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#166BF2" />
                <stop offset="50%" stopColor="#9B38C8" />
                <stop offset="100%" stopColor="#EA3323" />
              </linearGradient>
              <linearGradient id="zif-bottom" x1="6" y1="58" x2="58" y2="58" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#12B756" />
                <stop offset="55%" stopColor="#F9C20B" />
                <stop offset="82%" stopColor="#F7941D" />
                <stop offset="100%" stopColor="#EA3323" />
              </linearGradient>
              <linearGradient id="zif-left" x1="6" y1="6" x2="6" y2="58" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#EA3323" />
                <stop offset="40%" stopColor="#F9C20B" />
                <stop offset="75%" stopColor="#65C435" />
                <stop offset="100%" stopColor="#12B756" />
              </linearGradient>
              <linearGradient id="zif-mtn" x1="8" y1="45" x2="56" y2="45" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#65C435" />
                <stop offset="28%" stopColor="#F9C20B" />
                <stop offset="56%" stopColor="#F26C22" />
                <stop offset="82%" stopColor="#EA3323" />
                <stop offset="100%" stopColor="#C82A7E" />
              </linearGradient>
              <linearGradient id="zif-sun" x1="37" y1="16" x2="49" y2="28" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#7B43D6" />
                <stop offset="100%" stopColor="#C83B68" />
              </linearGradient>
              <clipPath id="zif-clip">
                <rect x="6" y="6" width="52" height="52" rx="12" />
              </clipPath>
            </defs>
            <g clipPath="url(#zif-clip)">
              <circle cx="43" cy="21.5" r="5.6" fill="url(#zif-sun)" />
              <path d="M7 45 L21.5 30.5 Q24.5 27.5 27.5 30.5 L35.5 39 Q38 41.5 40.5 39 L43.5 36 Q46 33.5 48.5 36 L57 45.5" stroke="url(#zif-mtn)" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </g>
            <path d="M6 18 C6 11.37 11.37 6 18 6 H46 C52.63 6 58 11.37 58 18" stroke="url(#zif-top)" strokeWidth="4.6" strokeLinecap="round" />
            <path d="M58 18 V46 C58 52.63 52.63 58 46 58" stroke="url(#zif-right)" strokeWidth="4.6" strokeLinecap="round" />
            <path d="M46 58 H18 C11.37 58 6 52.63 6 46" stroke="url(#zif-bottom)" strokeWidth="4.6" strokeLinecap="round" />
            <path d="M6 46 V18" stroke="url(#zif-left)" strokeWidth="4.6" strokeLinecap="round" />
          </svg>
          <span className="font-extrabold tracking-tight text-[#2D343C] dark:text-white">
            <span className="bg-gradient-to-r from-[#12B756] via-[#EA3323] to-[#0B5CFF] bg-clip-text text-transparent">Zunify</span> Img
          </span>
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
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {dict.footer.toolsHeading}
            </p>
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
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {dict.footer.guidesHeading}
            </p>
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
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {dict.footer.companyHeading}
            </p>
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
