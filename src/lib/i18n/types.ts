export type Locale = 'en' | 'es';

export const SUPPORTED_LOCALES: readonly Locale[] = ['en', 'es'] as const;

export function isLocale(value: string): value is Locale {
  return value === 'en' || value === 'es';
}

export function localePath(locale: Locale, path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (locale === 'en') {
    return normalized;
  }
  if (normalized === '/') {
    return '/es';
  }
  return `/es${normalized}`;
}

export function switchLocalePath(pathname: string, targetLocale: Locale): string {
  const cleanPath = pathname.split('?')[0].split('#')[0] || '/';
  const withoutEs =
    cleanPath === '/es'
      ? '/'
      : cleanPath.startsWith('/es/')
        ? cleanPath.slice(3)
        : cleanPath;
  return localePath(targetLocale, withoutEs);
}
