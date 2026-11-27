import { Mail } from 'lucide-react';
import { siteConfig } from '@/lib/config';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { localePath, type Locale } from '@/lib/i18n/types';
import { CookiePreferencesClient } from '@/components/consent/CookiePreferencesClient';
import { ConsentBanner } from '@/components/consent/ConsentBanner';

export function AboutPageView({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const isEs = locale === 'es';

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 space-y-6">
      <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
        {dict.legal.aboutTitle}
      </h1>
      <p className="text-base leading-relaxed text-slate-700 dark:text-slate-300">
        {isEs
          ? 'ZunifyImage es una suite de herramientas de imagen todo en uno publicada por Zunify LLC. Está diseñada para convertir, comprimir, redimensionar, recortar, editar y limpiar metadatos de tus fotografías directamente en tu navegador sin enviarlas a ningún servidor.'
          : 'ZunifyImage is an all-in-one browser image toolkit published by Zunify LLC. It is designed to convert, compress, resize, crop, edit, and clean photo metadata directly inside your browser without uploading your files to any server.'}
      </p>
      <section className="space-y-2">
        <h2 className="text-xl font-bold text-slate-950 dark:text-white">
          {isEs ? 'Arquitectura local y códecs propios' : 'Local architecture & self-hosted codecs'}
        </h2>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {isEs
            ? 'El procesamiento de píxeles utiliza las APIs de Canvas del navegador junto con bibliotecas abiertas alojadas en el mismo despliegue: libheif-js (WebAssembly) para HEIC/HEIF, @jsquash/avif (WebAssembly) para codificación/decodificación AVIF, upng-js para cuantización de paleta PNG, exifr para inspección local de metadatos y JSZip para archivos por lotes.'
            : 'Pixel processing relies on browser Canvas APIs alongside self-hosted open-source libraries served from the same deployment: libheif-js (WebAssembly) for HEIC/HEIF decoding, @jsquash/avif (WebAssembly) for AVIF encoding and fallback decoding, upng-js for PNG palette quantization, exifr for local EXIF/GPS inspection, and JSZip for local batch archive exports.'}
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-bold text-slate-950 dark:text-white">
          {isEs ? 'Separación de documentos' : 'Clean document isolation'}
        </h2>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {isEs
            ? 'Cada herramienta se abre mediante navegación completa en un documento independiente sin anuncios ni rastreadores. El directorio público y las guías mantienen la publicidad opcional desactivada hasta que otorgues consentimiento.'
            : 'Every image tool opens via full-document navigation into an isolated document free of advertising and analytics scripts. Optional ads on public directory and guide pages remain disabled until explicit consent is given.'}
        </p>
      </section>
      <ConsentBanner locale={locale} />
    </div>
  );
}

export function ContactPageView({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const isEs = locale === 'es';

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 space-y-6">
      <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
        {dict.legal.contactTitle}
      </h1>
      <p className="text-base leading-relaxed text-slate-700 dark:text-slate-300">
        {isEs
          ? '¿Encontraste un problema de formato, quieres informar un error o tienes preguntas sobre ZunifyImage? Escríbenos directamente a nuestro correo de soporte.'
          : 'Found a format issue, want to report a bug, or have a question about ZunifyImage? Reach Zunify LLC directly through our support email below.'}
      </p>

      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {dict.legal.supportEmailLabel}
          </p>
          <p className="mt-1 font-mono text-base font-semibold text-slate-950 dark:text-white">
            {siteConfig.supportEmail}
          </p>
        </div>

        <a
          href={`mailto:${siteConfig.supportEmail}?subject=${encodeURIComponent('ZunifyImage Support')}`}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
        >
          <Mail className="h-4 w-4" aria-hidden="true" />
          <span>{dict.legal.mailtoCta}</span>
        </a>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          {isEs
            ? 'Por favor no adjuntes fotos personales confidenciales al correo de soporte; describe el formato, navegador y dimensiones del archivo.'
            : 'Please do not send private personal photos to support; instead share the image format, dimensions, and browser details.'}
        </p>
      </div>
      <ConsentBanner locale={locale} />
    </div>
  );
}

export function PrivacyPageView({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const isEs = locale === 'es';

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 space-y-6">
      <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
        {dict.legal.privacyTitle}
      </h1>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        {isEs ? 'Última actualización: 26 de noviembre de 2026 · Zunify LLC' : 'Last updated: November 26, 2026 · Zunify LLC'}
      </p>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-950 dark:text-white">
          {isEs ? '1. Tus fotos permanecen en tu dispositivo' : '1. Your photos stay on your device'}
        </h2>
        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {isEs
            ? 'ZunifyImage procesa imágenes íntegramente en la memoria de tu navegador. Los archivos seleccionados, nombres de archivo, miniaturas, etiquetas EXIF/GPS y bytes exportados nunca se envían a servidores de Zunify LLC, servicios de analítica ni redes publicitarias.'
            : 'ZunifyImage processes images entirely in your browser memory. Selected files, filenames, thumbnails, EXIF/GPS metadata, canvases, and exported bytes are never transmitted to Zunify LLC servers, analytics services, crash reporters, or advertising networks.'}
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-950 dark:text-white">
          {isEs ? '2. Preferencias almacenadas localmente' : '2. Small local preferences'}
        </h2>
        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {isEs
            ? 'Solo guardamos en tu navegador preferencias mínimas no personales: tema visual (claro/oscuro) y tu elección de consentimiento de cookies para páginas públicas.'
            : 'We store only minimal non-personal preferences locally in your browser: your visual theme (light/dark) and your public-page advertising consent choice.'}
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-950 dark:text-white">
          {isEs ? '3. Publicidad opcional en páginas públicas' : '3. Optional advertising on public pages'}
        </h2>
        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {isEs
            ? 'Todas las páginas de herramientas (/tools/* y /es/tools/*) son documentos limpios sin anuncios ni rastreadores. En páginas públicas elegibles (directorio y guías), los anuncios de Adsterra solo pueden cargarse si las unidades están configuradas y otorgas consentimiento explícito. Puedes cambiar tu elección en cualquier momento en Preferencias de Cookies.'
            : 'All image workspace pages (/tools/* and /es/tools/*) are clean documents with zero advertising or tracking scripts. On eligible public directory and guide pages, Adsterra units load only when configured and explicitly accepted. You can change or withdraw consent anytime under Cookie Preferences.'}
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-950 dark:text-white">
          {isEs ? '4. Contacto' : '4. Contact'}
        </h2>
        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <a href={`mailto:${siteConfig.supportEmail}`} className="text-sky-700 underline dark:text-sky-400">
            {siteConfig.supportEmail}
          </a>
        </p>
      </section>
      <ConsentBanner locale={locale} />
    </div>
  );
}

export function TermsPageView({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const isEs = locale === 'es';

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 space-y-6">
      <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
        {dict.legal.termsTitle}
      </h1>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        {isEs ? 'Última actualización: 26 de noviembre de 2026 · Zunify LLC' : 'Last updated: November 26, 2026 · Zunify LLC'}
      </p>
      <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        {isEs
          ? 'ZunifyImage se ofrece tal cual para procesamiento local de imágenes en el navegador. Conservas todos los derechos sobre los archivos que proceses en tu dispositivo. Te recomendamos verificar siempre los resultados exportados y conservar copias de seguridad de tus originales.'
          : 'ZunifyImage is provided as-is for local in-browser image processing. You retain all rights to every file you process on your device. Always verify exported files and retain backups of original masters before overwriting local archives.'}
      </p>
      <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        {isEs
          ? 'Los límites probados (50 MB por archivo y 48 megapíxeles) existen para proteger la estabilidad de tu navegador y pueden variar según la memoria de tu dispositivo.'
          : 'Tested limits (50 MB per file and 48 megapixels) are enforced to protect browser stability and may vary depending on available device memory.'}
      </p>
      <ConsentBanner locale={locale} />
    </div>
  );
}

export function CookiesPageView({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 space-y-6">
      <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
        {dict.consent.preferencesTitle}
      </h1>
      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {dict.consent.preferencesIntro}
      </p>
      <CookiePreferencesClient locale={locale} />
    </div>
  );
}

export function NotFoundPageView({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);

  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
      <p className="font-mono text-sm font-semibold text-sky-700 dark:text-sky-400">404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
        {dict.legal.notFoundTitle}
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        {dict.legal.notFoundBody}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <a
          href={localePath(locale, '/')}
          className="inline-flex h-10 items-center rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950"
        >
          {dict.legal.notFoundBackHome}
        </a>
        <a
          href={localePath(locale, '/tools')}
          className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          {dict.legal.notFoundBrowseTools}
        </a>
      </div>
    </div>
  );
}
