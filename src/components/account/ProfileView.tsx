'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { getPhase1Dictionary } from '@/lib/i18n/phase1Dictionary';
import type { Locale } from '@/lib/i18n/types';
import {
  CloudApiError,
  fetchCloudStatus,
  fetchUserProfile,
  removeProfileAvatar,
  updateUserProfile,
  uploadProfileAvatar,
  type CloudStatusResponse,
  type UserProfileDto,
} from '@/lib/cloud/client';
import { authClient } from '@/lib/auth/client';
import { AccountShell } from './AccountShell';
import { UserAvatar } from './UserAvatar';

interface ProfileViewProps {
  locale: Locale;
}

const THEME_KEY = 'zunifyimage_theme_v1';

export function ProfileView({ locale }: ProfileViewProps) {
  const p = getPhase1Dictionary(locale).profile;

  const [status, setStatus] = useState<CloudStatusResponse | null>(null);
  const [profile, setProfile] = useState<UserProfileDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);

  const [fullName, setFullName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [country, setCountry] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<'en' | 'es'>(locale);
  const [preferredTheme, setPreferredTheme] = useState<'system' | 'light' | 'dark'>('system');

  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);
  const [avatarStorageFallback, setAvatarStorageFallback] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSessionExpired(false);
    try {
      const st = await fetchCloudStatus();
      setStatus(st);
      if (st.authenticated && st.services.database) {
        const prof = await fetchUserProfile();
        setProfile(prof);
        setFullName(prof.fullName);
        setDisplayName(prof.displayName);
        setBio(prof.bio);
        setCountry(prof.country);
        setPreferredLanguage(prof.preferredLanguage);
        setPreferredTheme(prof.preferredTheme);
      }
    } catch (err) {
      if (err instanceof CloudApiError && err.status === 401) {
        setSessionExpired(true);
      } else {
        setError(err instanceof Error ? err.message : p.loadError);
      }
    } finally {
      setLoading(false);
    }
  }, [p.loadError]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadProfile();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadProfile]);

  const applyThemeChoice = (themeChoice: 'system' | 'light' | 'dark') => {
    try {
      if (themeChoice === 'system') {
        window.localStorage.removeItem(THEME_KEY);
        const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
        document.documentElement.classList.toggle('dark', Boolean(prefersDark));
      } else {
        window.localStorage.setItem(THEME_KEY, themeChoice);
        document.documentElement.classList.toggle('dark', themeChoice === 'dark');
      }
      window.dispatchEvent(new Event('zunifyimage-theme-change'));
    } catch {
      // ignore
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const updated = await updateUserProfile({
        fullName,
        displayName,
        bio,
        country,
        preferredLanguage,
        preferredTheme,
      });
      setProfile(updated);
      applyThemeChoice(updated.preferredTheme);

      // Sync display name to Neon Auth user record when available
      const effectiveName = (updated.displayName || updated.fullName).trim();
      if (effectiveName) {
        try {
          await authClient.updateUser({ name: effectiveName });
        } catch {
          // Non-fatal: PostgreSQL user_profiles already persisted
        }
      }

      window.dispatchEvent(new Event('zunifyimage-auth-change'));
      setSuccessMessage(p.savedToast);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save profile changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarSelected = async (file: File) => {
    setUploadingAvatar(true);
    setError(null);
    setSuccessMessage(null);
    setAvatarStorageFallback(false);

    try {
      let width: number | undefined;
      let height: number | undefined;
      try {
        const bitmap = await createImageBitmap(file);
        width = bitmap.width;
        height = bitmap.height;
        bitmap.close();
      } catch {
        // Server inspects file header as well
      }

      const res = await uploadProfileAvatar({ file, width, height });
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              avatarAssetId: res.avatarAssetId,
              avatarUrl: res.avatarUrl,
            }
          : prev
      );
      window.dispatchEvent(new Event('zunifyimage-auth-change'));
      setSuccessMessage(p.avatarUpdatedToast);
    } catch (err) {
      if (
        err instanceof CloudApiError &&
        (err.code === 'PRIVATE_STORAGE_UNAVAILABLE' ||
          err.code === 'STORAGE_UNAVAILABLE' ||
          err.status === 503)
      ) {
        setAvatarStorageFallback(true);
        setError(p.avatarStorageUnavailable);
      } else {
        setError(err instanceof Error ? err.message : 'Could not upload profile picture.');
      }
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setRemovingAvatar(true);
    setError(null);
    setSuccessMessage(null);
    try {
      await removeProfileAvatar();
      setProfile((prev) => (prev ? { ...prev, avatarAssetId: null, avatarUrl: null } : prev));
      window.dispatchEvent(new Event('zunifyimage-auth-change'));
      setSuccessMessage(p.avatarRemovedToast);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove profile picture.');
    } finally {
      setRemovingAvatar(false);
    }
  };

  const formattedCreatedAt = profile?.accountCreatedAt
    ? new Intl.DateTimeFormat(locale === 'es' ? 'es-ES' : 'en-US', {
        dateStyle: 'long',
      }).format(new Date(profile.accountCreatedAt))
    : '—';

  return (
    <AccountShell
      locale={locale}
      activeSection="profile"
      title={p.pageTitle}
      subtitle={p.subtitle}
      status={status}
      loading={loading}
      sessionExpired={sessionExpired}
    >
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          data-testid="profile-success-toast"
          className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{successMessage}</span>
        </div>
      )}

      {profile && (
        <div className="space-y-6">
          {/* Avatar Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-bold text-slate-950 dark:text-white">
              {p.avatarSectionTitle}
            </h2>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <UserAvatar
                name={displayName || fullName}
                email={profile.email}
                avatarUrl={profile.avatarUrl}
                size="lg"
              />
              <div className="min-w-0 flex-1 space-y-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(e) => {
                    const picked = e.target.files?.[0];
                    if (picked) void handleAvatarSelected(picked);
                    e.currentTarget.value = '';
                  }}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => fileInputRef.current?.click()}
                    data-testid="profile-upload-avatar"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{uploadingAvatar ? p.uploadingAvatar : p.uploadAvatar}</span>
                  </button>
                  {profile.avatarUrl && (
                    <button
                      type="button"
                      disabled={removingAvatar}
                      onClick={() => void handleRemoveAvatar()}
                      data-testid="profile-remove-avatar"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{p.removeAvatar}</span>
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">{p.avatarHint}</p>
                {(!status?.services.storage || avatarStorageFallback) && (
                  <p className="text-xs text-amber-800 dark:text-amber-300">
                    {p.avatarStorageUnavailable}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Profile Form */}
          <form
            onSubmit={handleSave}
            className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            {/* Account Read-only Summary */}
            <div className="grid gap-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950">
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {p.emailLabel}
                </span>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {profile.email}
                  </span>
                  {profile.emailVerified ? (
                    <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                      {p.emailVerifiedBadge}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                      {p.emailUnverifiedBadge}
                    </span>
                  )}
                </div>
              </div>
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {p.accountCreatedLabel}
                </span>
                <p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-200">
                  {formattedCreatedAt}
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-full-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {p.fullNameLabel}
                </label>
                <input
                  id="profile-full-name"
                  data-testid="profile-full-name"
                  type="text"
                  maxLength={100}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-display-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {p.displayNameLabel}
                </label>
                <input
                  id="profile-display-name"
                  data-testid="profile-display-name"
                  type="text"
                  maxLength={60}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-country"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {p.countryLabel}
                </label>
                <input
                  id="profile-country"
                  data-testid="profile-country"
                  type="text"
                  maxLength={80}
                  value={country}
                  placeholder={p.countryPlaceholder}
                  onChange={(e) => setCountry(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-language"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {p.preferredLanguageLabel}
                </label>
                <select
                  id="profile-language"
                  data-testid="profile-language"
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value === 'es' ? 'es' : 'en')}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="en">English</option>
                  <option value="es">Español</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-theme"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {p.preferredThemeLabel}
                </label>
                <select
                  id="profile-theme"
                  data-testid="profile-theme"
                  value={preferredTheme}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPreferredTheme(
                      val === 'light' || val === 'dark' ? val : 'system'
                    );
                  }}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="system">{p.themeSystem}</option>
                  <option value="light">{p.themeLight}</option>
                  <option value="dark">{p.themeDark}</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-bio"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {p.bioLabel}
              </label>
              <textarea
                id="profile-bio"
                data-testid="profile-bio"
                rows={3}
                maxLength={280}
                value={bio}
                placeholder={p.bioPlaceholder}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <p className="text-right font-mono text-[11px] text-slate-400">
                {bio.length} / 280
              </p>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                data-testid="profile-save-button"
                className="inline-flex h-10 items-center justify-center rounded-lg bg-sky-700 px-5 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-50 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
              >
                {saving ? p.savingChanges : p.saveChanges}
              </button>
            </div>
          </form>
        </div>
      )}
    </AccountShell>
  );
}
