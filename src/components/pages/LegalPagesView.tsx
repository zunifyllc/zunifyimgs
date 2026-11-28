import { Mail } from 'lucide-react';
import { siteConfig } from '@/lib/config';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { localePath, type Locale } from '@/lib/i18n/types';
import { CookiePreferencesClient } from '@/components/consent/CookiePreferencesClient';
import { ConsentBanner } from '@/components/consent/ConsentBanner';
import { AdsterraSlot } from '@/components/ads/AdsterraSlot';
import { AdsterraStandaloneScripts } from '@/components/ads/AdsterraStandaloneScripts';

export function AboutPageView({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const isEs = locale === 'es';

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-6">
      <div className="max-w-3xl space-y-4">
        <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
          {dict.legal.aboutTitle}
        </h1>
        <p className="text-base leading-relaxed text-slate-700 dark:text-slate-300">
          {isEs
            ? 'ZunifyImage es una suite de herramientas de imagen todo en uno publicada por Zunify LLC. En modo invitado, puedes convertir, comprimir, redimensionar, recortar, editar y limpiar metadatos directamente en tu navegador sin subir tus archivos. Si eliges crear una cuenta gratuita y hacer clic en Subir o Guardar proyecto, tus imágenes y proyectos editables se guardan en almacenamiento privado vinculado únicamente a tu cuenta.'
            : 'ZunifyImage is an all-in-one image toolkit published by Zunify LLC. In guest mode, every conversion, compression, resize, crop, edit, and metadata cleanup runs directly inside your browser without uploading your files. When you choose to create an account and explicitly click Upload or Save Project, your original images and editable Photo Editor projects are saved in private cloud storage accessible only to your account.'}
        </p>
      </div>

      {/* Placement 1: Horizontal banner below intro */}
      <AdsterraSlot placement="horizontal" slotId="about-top" />

      <section className="max-w-3xl space-y-2">
        <h2 className="text-xl font-bold text-slate-950 dark:text-white">
          {isEs ? 'Arquitectura local y almacenamiento privado opcional' : 'Local processing & optional private cloud storage'}
        </h2>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {isEs
            ? 'El procesamiento de píxeles utiliza las APIs de Canvas del navegador junto con bibliotecas abiertas alojadas en el mismo despliegue: libheif-js (WebAssembly) para HEIC/HEIF, @jsquash/avif (WebAssembly) para AVIF, upng-js para cuantización PNG, exifr para metadatos y JSZip para lotes. Las cuentas opcionales y proyectos guardados usan Neon PostgreSQL, Neon Auth y almacenamiento privado de Uploadthing.'
            : 'Pixel processing relies on browser Canvas APIs alongside self-hosted open-source libraries served from the same deployment: libheif-js (WebAssembly) for HEIC/HEIF decoding, @jsquash/avif (WebAssembly) for AVIF encoding and fallback decoding, upng-js for PNG palette quantization, exifr for local EXIF/GPS inspection, and JSZip for local batch archive exports. Optional accounts and saved projects use Neon PostgreSQL, Neon Auth, and private Uploadthing storage.'}
        </p>
      </section>

      {/* Placement 2: Rectangle between body sections */}
      <AdsterraSlot placement="in-content" slotId="about-mid" />

      <section className="max-w-3xl space-y-2">
        <h2 className="text-xl font-bold text-slate-950 dark:text-white">
          {isEs ? 'Separación de documentos' : 'Clean document isolation'}
        </h2>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {isEs
            ? 'Cada herramienta, el editor de fotos, las páginas de cuenta, Mis imágenes y Mis proyectos se abren como documentos limpios sin acceso de scripts de terceros al DOM ni a tus datos.'
            : 'Every image tool, the Photo Editor, account pages, My Images, and My Projects open as clean documents with strict isolation so third-party scripts never access the parent document, cookies, or private files.'}
        </p>
      </section>

      {/* Placement 3: Native after body */}
      <AdsterraSlot placement="native" slotId="about-native" />

      {/* Placement 4: Horizontal banner before footer */}
      <AdsterraSlot placement="horizontal" slotId="about-bottom" />

      <AdsterraStandaloneScripts />
      <ConsentBanner locale={locale} />
    </div>
  );
}

export function ContactPageView({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const isEs = locale === 'es';

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-6">
      <div className="max-w-3xl space-y-4">
        <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
          {dict.legal.contactTitle}
        </h1>
        <p className="text-base leading-relaxed text-slate-700 dark:text-slate-300">
          {isEs
            ? '¿Encontraste un problema de formato, quieres informar un error o tienes preguntas sobre ZunifyImage? Escríbenos directamente a nuestro correo de soporte.'
            : 'Found a format issue, want to report a bug, or have a question about ZunifyImage? Reach Zunify LLC directly through our support email below.'}
        </p>
      </div>

      {/* Placement 1: Horizontal banner below intro */}
      <AdsterraSlot placement="horizontal" slotId="contact-top" />

      <div className="max-w-3xl rounded-xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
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

      {/* Placement 2: Rectangle after contact card */}
      <AdsterraSlot placement="in-content" slotId="contact-mid" />

      {/* Placement 3: Native */}
      <AdsterraSlot placement="native" slotId="contact-native" />

      {/* Placement 4: Horizontal banner before footer */}
      <AdsterraSlot placement="horizontal" slotId="contact-bottom" />

      <AdsterraStandaloneScripts />
      <ConsentBanner locale={locale} />
    </div>
  );
}

export function PrivacyPageView({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const isEs = locale === 'es';

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-6">
      <div className="max-w-3xl space-y-3">
        <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
          {dict.legal.privacyTitle}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {isEs ? 'Última actualización: 27 de noviembre de 2026 · Zunify LLC' : 'Last updated: November 27, 2026 · Zunify LLC'}
        </p>
      </div>

      {/* Placement 1: Horizontal banner below intro */}
      <AdsterraSlot placement="horizontal" slotId="privacy-top" />

      <section className="max-w-3xl space-y-2">
        <h2 className="text-lg font-bold text-slate-950 dark:text-white">
          {isEs ? '1. Procesamiento local en modo invitado' : '1. Local processing in guest mode'}
        </h2>
        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {isEs
            ? 'Cuando usas cualquier herramienta o el Editor de fotos sin subir ni guardar en una cuenta, tus imágenes se procesan íntegramente en la memoria de tu navegador. Ningún archivo se envía a servidores de Zunify LLC mientras trabajas como invitado.'
            : 'When you use any image tool or the Photo Editor without signing in and choosing Upload or Save Project, your photos are processed entirely in your browser memory. No image bytes are transmitted to Zunify LLC servers during guest editing or local export.'}
        </p>
      </section>

      <section className="max-w-3xl space-y-2">
        <h2 className="text-lg font-bold text-slate-950 dark:text-white">
          {isEs ? '2. Cuentas, Mis imágenes y proyectos guardados (opcional)' : '2. Optional accounts, My Images, and saved projects'}
        </h2>
        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {isEs
            ? 'Si creas una cuenta y eliges explícitamente Subir o Guardar proyecto, almacenamos los datos de tu cuenta con Neon Auth, los metadatos de tus imágenes y pasos de edición en Neon PostgreSQL, y los archivos originales privados en Uploadthing con control de acceso privado. Los archivos nunca se suben automáticamente al abrir una foto y solo tu sesión autenticada puede leerlos o eliminarlos.'
            : 'If you create an account and explicitly click Upload or Save Project, we store your account credentials via Neon Auth, your image metadata and editable project steps in Neon PostgreSQL, and your original image files in private Uploadthing storage. Files are never uploaded automatically when opened in the editor, and private stored assets can only be accessed, updated, or deleted by your authenticated account.'}
        </p>
      </section>

      {/* Placement 2: Rectangle between sections */}
      <AdsterraSlot placement="in-content" slotId="privacy-mid" />

      <section className="max-w-3xl space-y-2">
        <h2 className="text-lg font-bold text-slate-950 dark:text-white">
          {isEs ? '3. Preferencias locales y cookies de sesión' : '3. Local preferences & session cookies'}
        </h2>
        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {isEs
            ? 'Guardamos localmente tu tema visual (claro/oscuro) y tu elección de cookies en páginas públicas. Si inicias sesión, Neon Auth utiliza cookies de sesión HTTP-only para verificar tu identidad en el servidor.'
            : 'We store your visual theme (light/dark) and public-page cookie preference locally. If you sign in, Neon Auth sets HTTP-only session cookies so the server can verify your account securely.'}
        </p>
      </section>

      <section className="max-w-3xl space-y-2">
        <h2 className="text-lg font-bold text-slate-950 dark:text-white">
          {isEs ? '4. Aislamiento de espacios de trabajo y anuncios con consentimiento' : '4. Isolated workspaces & consent-gated advertising'}
        </h2>
        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {isEs
            ? 'Los anuncios solo se cargan tras tu consentimiento explícito y puedes retirarlo en Preferencias de cookies. En herramientas, el Editor de fotos, páginas de cuenta, Mis proyectos y Mis imágenes, ningún script publicitario puede ejecutarse en el documento principal ni acceder al DOM, cookies, archivos o datos de sesión.'
            : 'Advertising loads only after your explicit consent and can be withdrawn anytime in Cookie Preferences. On image tools, the Photo Editor, account pages, My Projects, and My Images, display slots run inside sandboxed frames with no access to the parent DOM, cookies, session, or private files.'}
        </p>
      </section>

      {/* Placement 3: Native after main sections */}
      <AdsterraSlot placement="native" slotId="privacy-native" />

      <section className="max-w-3xl space-y-2">
        <h2 className="text-lg font-bold text-slate-950 dark:text-white">
          {isEs ? '5. Contacto' : '5. Contact'}
        </h2>
        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <a href={`mailto:${siteConfig.supportEmail}`} className="text-sky-700 underline dark:text-sky-400">
            {siteConfig.supportEmail}
          </a>
        </p>
      </section>

      {/* Placement 4: Horizontal banner before footer */}
      <AdsterraSlot placement="horizontal" slotId="privacy-bottom" />

      <AdsterraStandaloneScripts />
      <ConsentBanner locale={locale} />
    </div>
  );
}

export function TermsPageView({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const isEs = locale === 'es';

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-6">
      <div className="max-w-3xl space-y-3">
        <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
          {dict.legal.termsTitle}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {isEs ? 'Última actualización: 27 de noviembre de 2026 · Zunify LLC' : 'Last updated: November 27, 2026 · Zunify LLC'}
        </p>
      </div>

      {/* Placement 1: Horizontal banner below intro */}
      <AdsterraSlot placement="horizontal" slotId="terms-top" />

      <p className="max-w-3xl text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        {isEs
          ? 'ZunifyImage se ofrece tal cual para procesamiento local de imágenes en el navegador y almacenamiento privado opcional de proyectos cuando creas una cuenta. Conservas todos los derechos sobre los archivos que procesas o guardas. Te recomendamos conservar copias de seguridad de tus originales.'
          : 'ZunifyImage is provided as-is for local browser image processing and optional private account storage for saved projects. You retain all rights to every file you process or store. Always verify exported files and retain backups of your original masters.'}
      </p>

      {/* Placement 2: Rectangle between body paragraphs */}
      <AdsterraSlot placement="in-content" slotId="terms-mid" />

      <p className="max-w-3xl text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        {isEs
          ? 'Los límites probados (50 MB locales, 25 MB en subida a la nube y 48 megapíxeles) existen para proteger la estabilidad del navegador y del servicio.'
          : 'Tested limits (50 MB locally, 25 MB per cloud upload, and 48 megapixels) are enforced to protect browser and service stability.'}
      </p>

      {/* Placement 3: Native */}
      <AdsterraSlot placement="native" slotId="terms-native" />

      {/* Placement 4: Horizontal banner before footer */}
      <AdsterraSlot placement="horizontal" slotId="terms-bottom" />

      <AdsterraStandaloneScripts />
      <ConsentBanner locale={locale} />
    </div>
  );
}

export function CookiesPageView({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-6">
      {/* Consent controls ALWAYS first; ad placements remain completely dormant until acceptance */}
      <div className="max-w-3xl space-y-4">
        <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
          {dict.consent.preferencesTitle}
        </h1>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {dict.consent.preferencesIntro}
        </p>
        <CookiePreferencesClient locale={locale} />
      </div>

      {/* Four consent-gated placements dormant until acceptance */}
      <AdsterraSlot placement="horizontal" slotId="cookies-top" />
      <AdsterraSlot placement="in-content" slotId="cookies-mid" />
      <AdsterraSlot placement="native" slotId="cookies-native" />
      <AdsterraSlot placement="horizontal" slotId="cookies-bottom" />

      <AdsterraStandaloneScripts />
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
