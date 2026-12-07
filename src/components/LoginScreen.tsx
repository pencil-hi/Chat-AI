import React, { useState } from 'react';
import { ArrowRight, Globe, MessageSquareText, Table2 } from 'lucide-react';
import { validateEmail } from '../shared/formatters';

interface LoginScreenProps {
  onLogin: (email: string) => Promise<void>;
  isLoading: boolean;
  serverError: string | null;
}

export function LoginScreen({ onLogin, isLoading, serverError }: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateEmail(email);
    if (!check.valid) {
      setValidationError(check.error || 'Please enter a valid email address.');
      return;
    }
    setValidationError(null);
    await onLogin(check.normalized);
  };

  const activeError = validationError || serverError;

  return (
    <main className="min-h-screen bg-[#FAFAFA] text-slate-900 flex flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <section className="lg:col-span-6 space-y-6">
          <div className="space-y-3">
            <p className="text-sm font-medium text-blue-600">MyChat Workspace</p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance leading-[1.15]">
              A multilingual AI chat desk with persistent history.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-prose">
              Sign in with your email to keep your preferred response language, switch between AI brains with automatic fallback, and review every question and answer in one searchable ledger.
            </p>
          </div>

          <div className="border-t border-zinc-200 pt-6 space-y-4">
            <div className="flex items-start gap-3">
              <Globe className="w-5 h-5 text-slate-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">20 World Languages</h2>
                <p className="text-sm text-slate-600">
                  Your language choice is saved to your profile and enforced across every reply.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MessageSquareText className="w-5 h-5 text-slate-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Dual-Brain Routing</h2>
                <p className="text-sm text-slate-600">
                  Use Gemini by default or select ChatGPT with automatic Gemini fallback.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Table2 className="w-5 h-5 text-slate-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Full Q&amp;A Record &amp; CSV Export</h2>
                <p className="text-sm text-slate-600">
                  Filter past conversations by language or UTC day and download clean spreadsheets anytime.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="lg:col-span-6">
          <div className="bg-white border border-zinc-200 rounded-xl p-6 sm:p-8 shadow-xs">
            <div className="mb-6">
              <h2 className="text-xl font-semibold text-slate-900">Sign in to MyChat</h2>
              <p className="text-sm text-slate-600 mt-1">
                Enter your email address to load your saved preferences and conversation log.
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Enter your email to start
                </label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  aria-invalid={Boolean(activeError)}
                  aria-describedby={activeError ? 'login-email-error' : undefined}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
                {activeError && (
                  <p id="login-email-error" role="alert" className="mt-2 text-sm text-red-600">
                    {activeError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                <span>{isLoading ? 'Signing in...' : 'Log in'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
