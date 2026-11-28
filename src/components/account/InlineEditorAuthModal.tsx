'use client';

import { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { getDictionary } from '@/lib/i18n/dictionaries';
import type { Locale } from '@/lib/i18n/types';
import { authClient } from '@/lib/auth/client';

interface InlineEditorAuthModalProps {
  locale: Locale;
  onClose: () => void;
  onAuthenticated: () => void;
}

/**
 * Allows a guest editing a photo to sign in or create an account in-place
 * without navigating away or losing their in-memory photo and edit history.
 */
export function InlineEditorAuthModal({
  locale,
  onClose,
  onAuthenticated,
}: InlineEditorAuthModalProps) {
  const dict = getDictionary(locale);
  const acc = dict.account;
  const ed = dict.workspace.editor;

  const [tab, setTab] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      if (tab === 'sign-in') {
        const res = await authClient.signIn.email({ email: email.trim(), password });
        if (res.error) {
          setErrorMsg(res.error.message || 'Sign in failed.');
          return;
        }
      } else {
        if (password.length < 8) {
          setErrorMsg(
            locale === 'es'
              ? 'La contraseña debe tener al menos 8 caracteres.'
              : 'Password must be at least 8 characters.'
          );
          return;
        }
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
      }
      window.dispatchEvent(new Event('zunifyimage-auth-change'));
      onAuthenticated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="inline-auth-title"
      data-testid="inline-editor-auth-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4 dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="inline-auth-title" className="text-lg font-bold text-slate-950 dark:text-white">
              {ed.guestSaveTitle}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {acc.modalKeepEditsNote}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={acc.cancelAction}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              setTab('sign-in');
              setErrorMsg(null);
            }}
            className={`h-9 rounded-md text-xs font-semibold ${
              tab === 'sign-in'
                ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-950 dark:text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {acc.modalSignInTab}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('sign-up');
              setErrorMsg(null);
            }}
            className={`h-9 rounded-md text-xs font-semibold ${
              tab === 'sign-up'
                ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-950 dark:text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {acc.modalSignUpTab}
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-900 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {tab === 'sign-up' && (
            <div>
              <label htmlFor="modal-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {acc.nameLabel}
              </label>
              <input
                id="modal-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          )}
          <div>
            <label htmlFor="modal-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {acc.emailLabel}
            </label>
            <input
              id="modal-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="modal-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {acc.passwordLabel}
            </label>
            <input
              id="modal-password"
              type="password"
              required
              minLength={tab === 'sign-up' ? 8 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              {acc.cancelAction}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-10 rounded-lg bg-sky-700 px-4 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-60 dark:bg-sky-500 dark:text-slate-950"
            >
              {submitting
                ? tab === 'sign-in'
                  ? acc.signingInButton
                  : acc.signingUpButton
                : tab === 'sign-in'
                  ? acc.signInButton
                  : acc.signUpButton}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
