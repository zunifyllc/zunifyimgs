'use client';

import { getDictionary } from '@/lib/i18n/dictionaries';
import type { Locale } from '@/lib/i18n/types';

interface CookiePreferencesClientProps {
  locale: Locale;
}

export function CookiePreferencesClient({ locale }: CookiePreferencesClientProps) {
  const dict = getDictionary(locale);
  const isEs = locale === 'es';

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="text-base font-semibold text-slate-950 dark:text-white">
        {isEs ? 'Cómo utiliza cookies ZunifyImage' : 'How ZunifyImage uses cookies'}
      </h2>
      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {dict.consent.workspaceIsolationNote}
      </p>
      <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        <li>
          {isEs
            ? 'Preferencias de interfaz: guardamos tu tema claro u oscuro en el almacenamiento local del navegador.'
            : 'Interface preferences: your light or dark theme preference is stored locally in your browser.'}
        </li>
        <li>
          {isEs
            ? 'Sesión de cuenta opcional: si inicias sesión, se utilizan cookies de sesión seguras HTTP-only para mantener tu cuenta activa.'
            : 'Optional account session: if you sign in, secure HTTP-only session cookies keep your account signed in.'}
        </li>
        <li>
          {isEs
            ? 'Publicidad de terceros: OnClickA y Adsterra muestran anuncios en ZunifyImage para mantener todas las herramientas gratuitas.'
            : 'Advertising partners: OnClickA and Adsterra display ads across ZunifyImage to keep all image tools free to use.'}
        </li>
      </ul>
    </div>
  );
}
