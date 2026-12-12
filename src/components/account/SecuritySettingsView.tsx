'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  MailCheck,
  Monitor,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { getPhase1Dictionary } from '@/lib/i18n/phase1Dictionary';
import { localePath, type Locale } from '@/lib/i18n/types';
import { authClient } from '@/lib/auth/client';
import {
  CloudApiError,
  deleteAccountData,
  fetchCloudStatus,
  type CloudStatusResponse,
} from '@/lib/cloud/client';
import { AccountShell } from './AccountShell';

interface SecuritySettingsViewProps {
  locale: Locale;
}

interface SessionItem {
  id: string;
  token?: string;
  userAgent?: string | null;
  ipAddress?: string | null;
  createdAt?: string | Date;
  updatedAt?: string | Date;
  expiresAt?: string | Date;
}

function evaluatePasswordStrength(password: string): 0 | 1 | 2 | 3 | 4 {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score++;
  return Math.min(4, Math.max(1, score)) as 0 | 1 | 2 | 3 | 4;
}

export function SecuritySettingsView({ locale }: SecuritySettingsViewProps) {
  const p1 = getPhase1Dictionary(locale);
  const sec = p1.security;

  const [status, setStatus] = useState<CloudStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);

  // Email verification
  const [sendingVerification, setSendingVerification] = useState(false);
  const [verificationMsg, setVerificationMsg] = useState<string | null>(null);
  const [verificationErr, setVerificationErr] = useState<string | null>(null);

  // Change password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [updatingPw, setUpdatingPw] = useState(false);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);
  const [sendingReset, setSendingReset] = useState(false);

  // Active sessions
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [currentSessionToken, setCurrentSessionToken] = useState<string | null>(null);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionsMsg, setSessionsMsg] = useState<string | null>(null);
  const [sessionsErr, setSessionsErr] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  // Account deletion modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    setSessionsLoading(true);
    setSessionsErr(null);
    try {
      const currentRes = await authClient.getSession();
      const currentData = (currentRes as { data?: { session?: { token?: string; id?: string } } })?.data;
      setCurrentSessionToken(currentData?.session?.token ?? currentData?.session?.id ?? null);

      const listRes = await authClient.listSessions();
      const rawList = (listRes as { data?: SessionItem[] })?.data;
      if (Array.isArray(rawList)) {
        setSessions(rawList);
      } else {
        setSessions([]);
      }
    } catch {
      setSessions([]);
    } finally {
      setSessionsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetchCloudStatus()
      .then((res) => {
        if (!active) return;
        setStatus(res);
        if (res.authenticated && res.services.auth) {
          void loadSessions();
        }
      })
      .catch(() => {
        if (active) setStatus(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadSessions]);

  const handleResendVerification = async () => {
    if (!status?.user?.email) return;
    setSendingVerification(true);
    setVerificationMsg(null);
    setVerificationErr(null);
    try {
      const callbackURL = `${window.location.origin}${localePath(locale, '/settings/security')}`;
      const res = await authClient.sendVerificationEmail({
        email: status.user.email,
        callbackURL,
      });
      if (res.error) {
        setVerificationErr(res.error.message || 'Could not send verification email.');
      } else {
        setVerificationMsg(sec.verificationSent);
      }
    } catch (err) {
      setVerificationErr(err instanceof Error ? err.message : 'Could not send verification email.');
    } finally {
      setSendingVerification(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(null);

    if (newPassword.length < 8) {
      setPwError(sec.passwordTooShort);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError(sec.passwordMismatch);
      return;
    }

    setUpdatingPw(true);
    try {
      const res = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: false,
      });
      if (res.error) {
        setPwError(res.error.message || 'Could not update password.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwSuccess(sec.passwordUpdatedToast);
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Could not update password.');
    } finally {
      setUpdatingPw(false);
    }
  };

  const handleSendPasswordReset = async () => {
    if (!status?.user?.email) return;
    setSendingReset(true);
    setPwError(null);
    setPwSuccess(null);
    try {
      const redirectTo = `${window.location.origin}${localePath(locale, '/reset-password')}`;
      const res = await fetch('/api/auth/request-password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          email: status.user.email,
          redirectTo,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string; message?: string } | null;
        setPwError(body?.message || body?.error || 'Could not request password reset.');
        return;
      }
      setPwSuccess(sec.resetEmailSentToast);
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Could not request password reset.');
    } finally {
      setSendingReset(false);
    }
  };

  const handleRevokeSession = async (session: SessionItem) => {
    if (!session.token) return;
    setRevokingId(session.id);
    setSessionsMsg(null);
    setSessionsErr(null);
    try {
      const res = await authClient.revokeSession({ token: session.token });
      if (res.error) {
        setSessionsErr(res.error.message || 'Could not revoke session.');
      } else {
        setSessions((prev) => prev.filter((s) => s.id !== session.id));
      }
    } catch (err) {
      setSessionsErr(err instanceof Error ? err.message : 'Could not revoke session.');
    } finally {
      setRevokingId(null);
    }
  };

  const handleRevokeOtherSessions = async () => {
    setRevokingId('others');
    setSessionsMsg(null);
    setSessionsErr(null);
    try {
      const res = await authClient.revokeOtherSessions();
      if (res.error) {
        setSessionsErr(res.error.message || 'Could not sign out other devices.');
      } else {
        setSessionsMsg(sec.otherSessionsRevokedToast);
        await loadSessions();
      }
    } catch (err) {
      setSessionsErr(err instanceof Error ? err.message : 'Could not sign out other devices.');
    } finally {
      setRevokingId(null);
    }
  };

  const handleSignOutCurrent = async () => {
    try {
      await authClient.signOut();
      window.dispatchEvent(new Event('zunifyimage-auth-change'));
      window.location.assign(localePath(locale, '/'));
    } catch {
      window.location.assign(localePath(locale, '/sign-in'));
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteConfirmText.trim() !== 'DELETE') return;
    setDeletingAccount(true);
    setDeleteError(null);
    try {
      await deleteAccountData({ confirmationText: 'DELETE' });
      try {
        await authClient.deleteUser();
      } catch {
        // Fallback: sign out even if Neon Auth provider blocks direct deleteUser
      }
      try {
        await authClient.signOut();
      } catch {
        // ignore
      }
      window.dispatchEvent(new Event('zunifyimage-auth-change'));
      window.location.assign(localePath(locale, '/'));
    } catch (err) {
      if (err instanceof CloudApiError && err.status === 401) {
        setSessionExpired(true);
        setDeleteModalOpen(false);
        return;
      }
      if (err instanceof CloudApiError && err.code === 'RECENT_AUTH_REQUIRED') {
        setDeleteError(sec.reauthRequiredNotice);
      } else {
        setDeleteError(err instanceof Error ? err.message : 'Could not delete account.');
      }
    } finally {
      setDeletingAccount(false);
    }
  };

  const strength = evaluatePasswordStrength(newPassword);
  const strengthText =
    strength <= 1
      ? sec.strengthWeak
      : strength === 2
        ? sec.strengthFair
        : strength === 3
          ? sec.strengthGood
          : sec.strengthStrong;
  const strengthBarColor =
    strength <= 1
      ? 'bg-rose-500'
      : strength === 2
        ? 'bg-amber-500'
        : strength === 3
          ? 'bg-sky-500'
          : 'bg-emerald-500';

  const formatDate = (val?: string | Date) => {
    if (!val) return '';
    try {
      return new Intl.DateTimeFormat(locale === 'es' ? 'es-ES' : 'en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(val));
    } catch {
      return String(val);
    }
  };

  return (
    <AccountShell
      locale={locale}
      activeSection="security"
      title={sec.pageTitle}
      subtitle={sec.subtitle}
      status={status}
      loading={loading}
      sessionExpired={sessionExpired}
    >
      {/* Email verification status */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <MailCheck className="h-5 w-5 text-sky-700 dark:text-sky-400" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-slate-950 dark:text-white">
                {sec.emailStatusTitle}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {status?.user?.email}
              </p>
            </div>
          </div>

          {status?.user?.emailVerified ? (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {p1.profile.emailVerifiedBadge}
            </span>
          ) : (
            <button
              type="button"
              disabled={sendingVerification}
              onClick={() => void handleResendVerification()}
              className="inline-flex h-9 items-center rounded-lg border border-sky-300 bg-sky-50 px-3.5 text-xs font-semibold text-sky-900 hover:bg-sky-100 disabled:opacity-60 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200"
            >
              {sendingVerification ? sec.resendingVerification : sec.resendVerification}
            </button>
          )}
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-400">
          {status?.user?.emailVerified ? sec.verifiedLabel : sec.unverifiedLabel}
        </p>

        {verificationMsg && (
          <div role="status" className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
            {verificationMsg}
          </div>
        )}
        {verificationErr && (
          <div role="alert" className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
            {verificationErr}
          </div>
        )}
      </section>

      {/* Change Password */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5">
          <KeyRound className="h-5 w-5 text-sky-700 dark:text-sky-400" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-950 dark:text-white">
            {sec.changePasswordTitle}
          </h2>
        </div>

        {pwError && (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2.5 text-xs text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{pwError}</span>
          </div>
        )}
        {pwSuccess && (
          <div role="status" className="flex items-start gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{pwSuccess}</span>
          </div>
        )}

        <form onSubmit={handleChangePassword} className="grid max-w-lg gap-4">
          <div>
            <label htmlFor="sec-current-pw" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {sec.currentPasswordLabel}
            </label>
            <div className="relative mt-1.5">
              <input
                id="sec-current-pw"
                type={showCurrentPw ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-3 pr-10 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPw((v) => !v)}
                aria-label={showCurrentPw ? sec.hidePassword : sec.showPassword}
                className="absolute right-2 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
              >
                {showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="sec-new-pw" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {sec.newPasswordLabel}
            </label>
            <div className="relative mt-1.5">
              <input
                id="sec-new-pw"
                type={showNewPw ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-3 pr-10 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowNewPw((v) => !v)}
                aria-label={showNewPw ? sec.hidePassword : sec.showPassword}
                className="absolute right-2 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
              >
                {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {newPassword.length > 0 && (
              <div className="mt-2 space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
                  <span>{sec.strengthLabel}</span>
                  <span className="font-semibold">{strengthText}</span>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {[1, 2, 3, 4].map((step) => (
                    <div
                      key={step}
                      className={`h-1.5 rounded-full ${
                        strength >= step ? strengthBarColor : 'bg-slate-200 dark:bg-slate-800'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="sec-confirm-pw" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {sec.confirmPasswordLabel}
            </label>
            <div className="relative mt-1.5">
              <input
                id="sec-confirm-pw"
                type={showConfirmPw ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-3 pr-10 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPw((v) => !v)}
                aria-label={showConfirmPw ? sec.hidePassword : sec.showPassword}
                className="absolute right-2 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
              >
                {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={updatingPw}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-sky-700 px-5 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-60 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
            >
              {updatingPw ? sec.updatingPasswordButton : sec.updatePasswordButton}
            </button>
            <button
              type="button"
              disabled={sendingReset}
              onClick={() => void handleSendPasswordReset()}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {sec.sendResetEmailButton}
            </button>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">{sec.forgotPasswordHint}</p>
        </form>
      </section>

      {/* Active Sessions */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Monitor className="h-5 w-5 text-sky-700 dark:text-sky-400" aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-950 dark:text-white">
                {sec.sessionsTitle}
              </h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">{sec.sessionsSubtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={revokingId !== null}
              onClick={() => void handleRevokeOtherSessions()}
              className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {sec.signOutOtherDevices}
            </button>
            <button
              type="button"
              onClick={() => void handleSignOutCurrent()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 text-xs font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{sec.signOutCurrentDevice}</span>
            </button>
          </div>
        </div>

        {sessionsMsg && (
          <div role="status" className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
            {sessionsMsg}
          </div>
        )}
        {sessionsErr && (
          <div role="alert" className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
            {sessionsErr}
          </div>
        )}

        {sessionsLoading ? (
          <div className="h-16 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
        ) : sessions.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">{sec.noSessionsFound}</p>
        ) : (
          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {sessions.map((s) => {
              const isCurrent =
                Boolean(currentSessionToken) &&
                (s.token === currentSessionToken || s.id === currentSessionToken);
              return (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {s.userAgent ? s.userAgent.slice(0, 90) : sec.unknownDevice}
                      </p>
                      {isCurrent && (
                        <span className="shrink-0 rounded border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                          {sec.currentDeviceBadge}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {s.createdAt ? formatDate(s.createdAt) : ''}
                      {s.ipAddress ? ` · ${s.ipAddress}` : ''}
                    </p>
                  </div>
                  {!isCurrent && s.token && (
                    <button
                      type="button"
                      disabled={revokingId === s.id}
                      onClick={() => void handleRevokeSession(s)}
                      className="inline-flex h-8 items-center rounded-md border border-slate-300 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      {sec.revokeSessionButton}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Danger Zone: Delete Account */}
      <section className="rounded-xl border border-rose-300 bg-rose-50/60 p-5 space-y-3 dark:border-rose-900 dark:bg-rose-950/20">
        <div className="flex items-center gap-2.5 text-rose-900 dark:text-rose-200">
          <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
          <h2 className="text-base font-bold">{sec.dangerZoneTitle}</h2>
        </div>
        <p className="text-xs leading-relaxed text-rose-900/90 dark:text-rose-200/90">
          {sec.dangerZoneBody}
        </p>
        <button
          type="button"
          onClick={() => {
            setDeleteModalOpen(true);
            setDeleteConfirmText('');
            setDeleteError(null);
          }}
          data-testid="open-delete-account-modal"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-rose-700 px-4 text-xs font-semibold text-white hover:bg-rose-800"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span>{sec.deleteAccountButton}</span>
        </button>
      </section>

      {/* Delete Account Modal */}
      {deleteModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <form
            onSubmit={handleDeleteAccount}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4 dark:border-slate-700 dark:bg-slate-900"
          >
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              {sec.deleteModalTitle}
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {sec.deleteModalBody}
            </p>
            {deleteError && (
              <div role="alert" className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
                {deleteError}
              </div>
            )}
            <div>
              <label
                htmlFor="delete-account-confirm"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {sec.deleteConfirmLabel}
              </label>
              <input
                id="delete-account-confirm"
                type="text"
                autoComplete="off"
                placeholder={sec.deleteConfirmPlaceholder}
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setDeleteModalOpen(false)}
                className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                {locale === 'es' ? 'Cancelar' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={deletingAccount || deleteConfirmText.trim() !== 'DELETE'}
                className="h-10 rounded-lg bg-rose-700 px-4 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
              >
                {deletingAccount ? sec.deletingAccountButton : sec.deleteConfirmButton}
              </button>
            </div>
          </form>
        </div>
      )}
    </AccountShell>
  );
}
