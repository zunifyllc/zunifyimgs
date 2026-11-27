export type ConsentState = 'unset' | 'accepted' | 'declined';

export const CONSENT_STORAGE_KEY = 'zunifyimage_consent_v1';
const CONSENT_COOKIE_NAME = 'zunifyimage_consent';
const CONSENT_EVENT = 'zunifyimage-consent-change';

export function readConsent(): ConsentState {
  if (typeof window === 'undefined') return 'unset';
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (raw === 'accepted' || raw === 'declined') return raw;
  } catch {
    // ignore storage errors
  }
  try {
    const match = document.cookie
      .split('; ')
      .find((row) => row.startsWith(`${CONSENT_COOKIE_NAME}=`));
    const value = match?.split('=')[1];
    if (value === 'accepted' || value === 'declined') return value;
  } catch {
    // ignore cookie errors
  }
  return 'unset';
}

export function writeConsent(next: 'accepted' | 'declined', options?: { reloadOnWithdraw?: boolean }): void {
  if (typeof window === 'undefined') return;
  const previous = readConsent();
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, next);
  } catch {
    // ignore
  }
  try {
    document.cookie = `${CONSENT_COOKIE_NAME}=${next}; path=/; max-age=15552000; SameSite=Lax`;
  } catch {
    // ignore
  }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: next }));

  // If withdrawing consent after previously accepting on a public page,
  // return to a clean document so no previously mounted ad script remains active.
  if (options?.reloadOnWithdraw && previous === 'accepted' && next === 'declined') {
    window.location.reload();
  }
}

export function subscribeConsent(callback: (state: ConsentState) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => callback(readConsent());
  window.addEventListener(CONSENT_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(CONSENT_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}
