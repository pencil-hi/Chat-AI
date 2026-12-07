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
    <main className="min-h-screen bg-[#F5F6F8] text-slate-900 flex flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <section className="lg:col-span-6 space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-semibold tracking-wide text-[#1E3A5F]">
              MyChat Workspace
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance leading-[1.15]">
              A multilingual AI chat desk with persistent history.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-prose">
              Sign in with your email to keep your preferred response language, switch between AI brains with automatic fallback, and review every question and answer in one searchable ledger.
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
                  Use Gemini by default or select ChatGPT with automatic Gemini fallback.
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
                  Filter past conversations by language or UTC day and download clean spreadsheets anytime.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="lg:col-span-6">
          <div className="bg-white border border-[#E2E5EC] rounded-xl p-6 sm:p-8 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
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
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAFBFD] border border-[#D5D9E2] rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] transition-colors"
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
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#172E4D] disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-2"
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
