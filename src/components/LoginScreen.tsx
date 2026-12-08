import React, { useState } from 'react';
import { ArrowRight, Globe, Mail, MessageSquareText, Table2 } from 'lucide-react';
import { validateEmail } from '../shared/formatters';

export type AuthProviderKind = 'google' | 'apple' | 'email';
export type EmailAuthMode = 'signin' | 'signup';

interface LoginScreenProps {
  onProviderLogin: (provider: 'google' | 'apple') => Promise<void>;
  onEmailAuth: (mode: EmailAuthMode, email: string, password: string) => Promise<void>;
  onPasswordReset: (email: string) => Promise<void>;
  loadingProvider: AuthProviderKind | null;
  serverError: string | null;
  serverNotice: string | null;
}

export function LoginScreen({
  onProviderLogin,
  onEmailAuth,
  onPasswordReset,
  loadingProvider,
  serverError,
  serverNotice,
}: LoginScreenProps) {
  const [emailMode, setEmailMode] = useState<EmailAuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const isBusy = loadingProvider !== null;

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateEmail(email);
    if (!check.valid) {
      setValidationError(check.error || 'Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setValidationError('Password must be at least 6 characters.');
      return;
    }
    setValidationError(null);
    await onEmailAuth(emailMode, check.normalized, password);
  };

  const handleResetClick = async () => {
    const check = validateEmail(email);
    if (!check.valid) {
      setValidationError('Enter your email address above first so we know where to send the reset link.');
      return;
    }
    setValidationError(null);
    await onPasswordReset(check.normalized);
  };

  const displayedError = validationError || serverError;

  return (
    <main className="min-h-screen bg-[#F5F6F8] text-slate-900 flex flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <section className="lg:col-span-6 space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-semibold tracking-wide text-[#1E3A5F]">
              MyChat Workspace
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance leading-[1.15]">
              A multilingual AI chat desk with persistent cloud history.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-prose">
              Sign in with Google, Apple, or email to keep your preferred response language, save every conversation across app updates and devices, and review every question and answer in one searchable ledger.
            </p>
          </div>

          <div className="border-t border-[#E2E5EC] pt-6 space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-white border border-[#E2E5EC] flex items-center justify-center text-[#1E3A5F] shrink-0 shadow-2xs">
                <Globe className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">20 World Languages</h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  Your language choice is saved to your profile and enforced across every reply.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-white border border-[#E2E5EC] flex items-center justify-center text-[#1E3A5F] shrink-0 shadow-2xs">
                <MessageSquareText className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Dual-Brain Routing</h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  Use Gemini by default or select Chat GPT with automatic Gemini fallback.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-white border border-[#E2E5EC] flex items-center justify-center text-[#1E3A5F] shrink-0 shadow-2xs">
                <Table2 className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Full Q&amp;A Record &amp; CSV Export</h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  All chats and custom titles are stored safely in the cloud and preserved across every update.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="lg:col-span-6">
          <div className="bg-white border border-[#E2E5EC] rounded-xl p-6 sm:p-8 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
            <div className="mb-5">
              <h2 className="text-xl font-semibold text-slate-900">Sign in to MyChat</h2>
              <p className="text-sm text-slate-600 mt-1">
                Sign in with Google, Apple, or your email address to access your saved chats and preferences.
              </p>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => void onProviderLogin('google')}
                disabled={isBusy}
                className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#172E4D] disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-2"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                <span>{loadingProvider === 'google' ? 'Signing in...' : 'Continue with Google'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => void onProviderLogin('apple')}
                disabled={isBusy}
                className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-medium text-white bg-[#111827] rounded-lg hover:bg-[#1F2937] disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-2"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08c-.744.9-1.99 1.57-2.987 1.57c-.12 0-.23-.02-.3-.03c-.01-.06-.04-.22-.04-.39c0-1.15.572-2.27 1.206-2.98c.804-.94 2.142-1.64 3.248-1.68c.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12c-.945 1.34-1.94 2.71-3.43 2.71c-1.517 0-1.9-.88-3.63-.88c-1.698 0-2.302.91-3.67.91c-1.377 0-2.332-1.26-3.428-2.8c-1.287-1.82-2.323-4.63-2.323-7.28c0-4.28 2.797-6.55 5.552-6.55c1.448 0 2.675.95 3.6.95c.865 0 2.222-1.01 3.902-1.01c.613 0 2.886.06 4.374 2.19c-.13.09-2.383 1.37-2.383 4.19c0 3.26 2.854 4.42 2.955 4.45Z"
                  />
                </svg>
                <span>{loadingProvider === 'apple' ? 'Signing in...' : 'Continue with Apple'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <div className="relative py-2">
                <div className="absolute inset-0 flex items-center" aria-hidden="true">
                  <div className="w-full border-t border-[#E2E5EC]" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-white px-3 text-xs font-medium text-slate-400">
                    or continue with email
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1 p-1 bg-[#F5F6F8] border border-[#E2E5EC] rounded-lg" role="tablist" aria-label="Email sign-in mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={emailMode === 'signin'}
                  onClick={() => {
                    setEmailMode('signin');
                    setValidationError(null);
                  }}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                    emailMode === 'signin'
                      ? 'bg-white text-slate-900 shadow-2xs border border-[#E2E5EC]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={emailMode === 'signup'}
                  onClick={() => {
                    setEmailMode('signup');
                    setValidationError(null);
                  }}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                    emailMode === 'signup'
                      ? 'bg-white text-slate-900 shadow-2xs border border-[#E2E5EC]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Create account
                </button>
              </div>

              <form onSubmit={(e) => void handleEmailSubmit(e)} noValidate className="space-y-3">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 mb-1">
                    Email address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    disabled={isBusy}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (validationError) setValidationError(null);
                    }}
                    placeholder="you@example.com"
                    className="w-full px-3 py-2 text-sm bg-[#FAFBFD] border border-[#D5D9E2] rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="login-password" className="block text-xs font-medium text-slate-700">
                      Password
                    </label>
                    {emailMode === 'signin' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleResetClick()}
                        className="text-xs font-medium text-[#1E3A5F] hover:underline disabled:opacity-50"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <input
                    id="login-password"
                    type="password"
                    autoComplete={emailMode === 'signup' ? 'new-password' : 'current-password'}
                    value={password}
                    disabled={isBusy}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (validationError) setValidationError(null);
                    }}
                    placeholder={emailMode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
                    className="w-full px-3 py-2 text-sm bg-[#FAFBFD] border border-[#D5D9E2] rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-900 bg-white border border-[#D5D9E2] rounded-lg hover:bg-[#FAFBFD] disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap shadow-[0_1px_2px_rgba(15,23,42,0.03)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-2"
                >
                  <Mail className="w-4 h-4 text-[#1E3A5F]" aria-hidden="true" />
                  <span>
                    {loadingProvider === 'email'
                      ? emailMode === 'signup'
                        ? 'Creating account...'
                        : 'Signing in...'
                      : emailMode === 'signup'
                        ? 'Create account with Email'
                        : 'Sign in with Email'}
                  </span>
                </button>
              </form>

              {serverNotice && (
                <p role="status" className="text-sm text-[#1E3A5F] bg-[#F0F4F8] border border-[#C7D5E5] rounded-lg px-3.5 py-2.5">
                  {serverNotice}
                </p>
              )}

              {displayedError && (
                <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
                  {displayedError}
                </p>
              )}

              <p className="text-xs text-slate-500 leading-relaxed pt-1">
                Each person&apos;s workspace is private to their account and persists across app updates.
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
