'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, KeyRound, Lock, Mail, User } from 'lucide-react';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { localePath, type Locale } from '@/lib/i18n/types';
import { authClient } from '@/lib/auth/client';
import { fetchCloudStatus, type CloudStatusResponse } from '@/lib/cloud/client';
import { CloudUnavailableNotice } from './CloudUnavailableNotice';
import { AdsterraSlot } from '@/components/ads/AdsterraSlot';

export type AuthMode = 'sign-in' | 'sign-up' | 'forgot-password';

interface AuthPageViewProps {
  locale: Locale;
  mode: AuthMode;
}

function getSafeNextPath(rawNext: string | null, fallback: string): string {
  if (!rawNext || !rawNext.startsWith('/') || rawNext.startsWith('//')) {
    return fallback;
  }
  return rawNext;
}

export function AuthPageView({ locale, mode }: AuthPageViewProps) {
  const dict = getDictionary(locale);
  const acc = dict.account;

  const [cloudStatus, setCloudStatus] = useState<CloudStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [nextPath, setNextPath] = useState<string>(localePath(locale, '/projects'));

  useEffect(() => {
    let active = true;
    void fetchCloudStatus()
      .then((res) => {
        if (!active) return;
        const params = new URLSearchParams(window.location.search);
        const safeNext = getSafeNextPath(params.get('next'), localePath(locale, '/projects'));
        setNextPath(safeNext);
        const tokenParam = params.get('token');
        if (tokenParam) {
          setResetToken(tokenParam);
        }
        setCloudStatus(res);
        if (res.authenticated && mode !== 'forgot-password') {
          window.location.assign(safeNext);
        }
      })
      .catch(() => {
        if (active) setCloudStatus(null);
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });

    return () => {
      active = false;
    };
  }, [locale, mode]);

  const authConfigured = cloudStatus?.services.auth ?? false;

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const res = await authClient.signIn.email({
        email: email.trim(),
        password,
      });
      if (res.error) {
        setErrorMsg(res.error.message || 'Sign in failed. Check your email and password.');
        return;
      }
      window.dispatchEvent(new Event('zunifyimage-auth-change'));
      window.location.assign(nextPath);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (password.length < 8) {
      setErrorMsg(
        locale === 'es'
          ? 'La contraseña debe tener al menos 8 caracteres.'
          : 'Password must be at least 8 characters.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const displayName = name.trim() || email.trim().split('@')[0] || 'ZunifyImage User';
      const res = await authClient.signUp.email({
        email: email.trim(),
        password,
        name: displayName,
      });
      if (res.error) {
        setErrorMsg(res.error.message || 'Account creation failed.');
        return;
      }
      window.dispatchEvent(new Event('zunifyimage-auth-change'));
      window.location.assign(nextPath);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Account creation failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const redirectTo = `${window.location.origin}${localePath(locale, '/forgot-password')}`;
      const res = await fetch('/api/auth/request-password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          email: email.trim(),
          redirectTo,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string; message?: string } | null;
        setErrorMsg(body?.message || body?.error || 'Could not request password reset.');
        return;
      }
      setSuccessMsg(acc.resetSentMessage);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not request password reset.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (newPassword.length < 8) {
      setErrorMsg(
        locale === 'es'
          ? 'La nueva contraseña debe tener al menos 8 caracteres.'
          : 'New password must be at least 8 characters.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await authClient.resetPassword({
        token: resetToken.trim(),
        newPassword,
      });
      if (res.error) {
        setErrorMsg(res.error.message || 'Could not reset password.');
        return;
      }
      setSuccessMsg(acc.resetSuccessMessage);
      setNewPassword('');
      setResetToken('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  const title =
    mode === 'sign-in'
      ? acc.signInTitle
      : mode === 'sign-up'
        ? acc.signUpTitle
        : acc.forgotTitle;
  const subtitle =
    mode === 'sign-in'
      ? acc.signInSubtitle
      : mode === 'sign-up'
        ? acc.signUpSubtitle
        : acc.forgotSubtitle;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6">
      <div className="mx-auto max-w-md space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
          {title}
        </h1>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">{subtitle}</p>
      </div>

      {/* Placement 1: Isolated horizontal banner above auth card */}
      <AdsterraSlot placement="horizontal" slotId={`auth-${mode}-top`} isolated />

      <div className="mx-auto max-w-md">

      {statusLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          {acc.loadingLabel}
        </div>
      ) : !authConfigured ? (
        <CloudUnavailableNotice
          locale={locale}
          missingVariables={cloudStatus?.services.missingVariables ?? []}
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900">
          {errorMsg && (
            <div
              role="alert"
              data-testid="auth-error"
              className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              data-testid="auth-success"
              className="flex items-start gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          {mode === 'sign-in' && (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {acc.emailLabel}
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" aria-hidden="true" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {acc.passwordLabel}
                  </label>
                  <a
                    href={localePath(locale, '/forgot-password')}
                    className="text-xs font-medium text-sky-700 hover:underline dark:text-sky-400"
                  >
                    {acc.forgotPasswordLink}
                  </a>
                </div>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" aria-hidden="true" />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                data-testid="auth-submit-sign-in"
                className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
              >
                {submitting ? acc.signingInButton : acc.signInButton}
              </button>
            </form>
          )}

          {mode === 'sign-up' && (
            <form onSubmit={handleSignUp} className="space-y-4">
              <div>
                <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {acc.nameLabel}
                </label>
                <div className="relative mt-1.5">
                  <User className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" aria-hidden="true" />
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {acc.emailLabel}
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" aria-hidden="true" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {acc.passwordLabel}
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" aria-hidden="true" />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                data-testid="auth-submit-sign-up"
                className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
              >
                {submitting ? acc.signingUpButton : acc.signUpButton}
              </button>
            </form>
          )}

          {mode === 'forgot-password' && (
            <div className="space-y-6">
              <form onSubmit={handleRequestReset} className="space-y-4">
                <div>
                  <label htmlFor="reset-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {acc.emailLabel}
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60 dark:bg-sky-500 dark:text-slate-950"
                >
                  {acc.sendResetButton}
                </button>
              </form>

              <form onSubmit={handleConfirmReset} className="space-y-4 border-t border-slate-200 pt-5 dark:border-slate-800">
                <div>
                  <label htmlFor="reset-token" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {acc.resetTokenLabel}
                  </label>
                  <div className="relative mt-1.5">
                    <KeyRound className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" aria-hidden="true" />
                    <input
                      id="reset-token"
                      type="text"
                      required
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="reset-new-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {acc.newPasswordLabel}
                  </label>
                  <input
                    id="reset-new-password"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-10 w-full items-center justify-center rounded-lg border border-slate-300 bg-slate-50 px-4 text-sm font-semibold text-slate-900 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {acc.confirmResetButton}
                </button>
              </form>
            </div>
          )}

          <div className="border-t border-slate-200 pt-4 text-center text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
            {mode === 'sign-in' && (
              <span>
                {acc.noAccountPrompt}{' '}
                <a
                  href={`${localePath(locale, '/sign-up')}?next=${encodeURIComponent(nextPath)}`}
                  className="font-semibold text-sky-700 hover:underline dark:text-sky-400"
                >
                  {acc.signUpButton}
                </a>
              </span>
            )}
            {mode === 'sign-up' && (
              <span>
                {acc.haveAccountPrompt}{' '}
                <a
                  href={`${localePath(locale, '/sign-in')}?next=${encodeURIComponent(nextPath)}`}
                  className="font-semibold text-sky-700 hover:underline dark:text-sky-400"
                >
                  {acc.signInButton}
                </a>
              </span>
            )}
            {mode === 'forgot-password' && (
              <a
                href={localePath(locale, '/sign-in')}
                className="font-semibold text-sky-700 hover:underline dark:text-sky-400"
              >
                {acc.backToSignIn}
              </a>
            )}
          </div>
        </div>
      )}
      </div>

      {/* Placements 2–4: Isolated display slots outside auth form */}
      <AdsterraSlot placement="in-content" slotId={`auth-${mode}-mid`} isolated />
      <AdsterraSlot placement="native" slotId={`auth-${mode}-native`} isolated />
      <AdsterraSlot placement="horizontal" slotId={`auth-${mode}-bottom`} isolated />
    </div>
  );
}
