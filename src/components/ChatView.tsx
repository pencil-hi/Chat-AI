import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ImagePlus, RefreshCw, Send } from 'lucide-react';
import { displayTime } from '../shared/formatters';
import { MarkdownMessage } from './MarkdownMessage';
import type { ChatMessage, ProviderName } from '../types';

interface ChatViewProps {
  messages: ChatMessage[];
  language: string;
  provider: ProviderName;
  isSending: boolean;
  sendingMode?: 'text' | 'image';
  isLoadingSession: boolean;
  error: string | null;
  onSendMessage: (content: string) => Promise<void>;
  onMakePicture: (prompt: string) => Promise<void>;
  onRetryLast: () => Promise<void>;
}

const STARTER_PROMPTS = [
  'Explain how SQLite stores data in a single file.',
  'Draft a short friendly welcome note for a new teammate.',
  'Summarize three practical habits for learning a new language.',
  'Give me a quick 5-minute dinner idea using pantry staples.',
];

export function ChatView({
  messages,
  language,
  provider,
  isSending,
  sendingMode = 'text',
  isLoadingSession,
  error,
  onSendMessage,
  onMakePicture,
  onRetryLast,
}: ChatViewProps) {
  const [draft, setDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isSending]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [draft]);

  const submitDraft = async () => {
    const trimmed = draft.trim();
    if (!trimmed || isSending) return;
    setDraft('');
    await onSendMessage(trimmed);
  };

  const submitPicture = async () => {
    const trimmed = draft.trim();
    if (!trimmed || isSending) return;
    setDraft('');
    await onMakePicture(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submitDraft();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitDraft();
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-[#F5F6F8]">
      <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6">
        <div className="max-w-3xl mx-auto space-y-6">
          {isLoadingSession ? (
            <div className="space-y-4 py-4" aria-label="Loading conversation">
              <div className="h-16 bg-white border border-[#E2E5EC] rounded-xl animate-pulse" />
              <div className="h-24 bg-white border border-[#E2E5EC] rounded-xl animate-pulse" />
            </div>
          ) : messages.length === 0 ? (
            <div className="py-10 sm:py-16 space-y-8">
              <div className="space-y-2.5 max-w-xl">
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
                  Start a conversation
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Responses are configured for{' '}
                  <span className="font-medium text-slate-900">{language}</span> using{' '}
                  <span className="font-medium text-slate-900">{provider}</span>. Every message is logged with its UTC timestamp to your history record.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={isSending}
                    onClick={() => void onSendMessage(prompt)}
                    className="group text-left p-4 bg-white border border-[#E2E5EC] rounded-xl text-sm text-slate-800 hover:border-[#C7CEDB] hover:bg-[#FAFBFD] shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors flex items-start justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
                  >
                    <span className="leading-snug">{prompt}</span>
                    <ArrowUpRight
                      className="w-4 h-4 text-slate-400 group-hover:text-[#1E3A5F] shrink-0 mt-0.5 transition-colors"
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6" role="log" aria-label="Chat messages">
              {messages.map((msg, idx) => {
                const isUser = msg.role === 'user';
                const ts = displayTime(msg.created_at);
                return (
                  <article
                    key={msg.id ?? `${msg.created_at}-${idx}`}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5 px-1">
                      <span className="font-medium text-slate-700">
                        {isUser ? 'You' : msg.ai_used}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{ts} UTC</span>
                      <span aria-hidden="true">·</span>
                      <span>{msg.language}</span>
                    </div>

                    {isUser ? (
                      <div className="max-w-[88%] sm:max-w-[76%] rounded-xl px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap break-words bg-[#1E3A5F] text-white shadow-[0_1px_2px_rgba(15,23,42,0.08)]">
                        {msg.content}
                      </div>
                    ) : (
                      <div className="w-full max-w-full sm:max-w-[92%] rounded-xl px-6 py-5 bg-white border border-[#E2E5EC] shadow-[0_1px_2px_rgba(15,23,42,0.04)] break-words">
                        <MarkdownMessage content={msg.content} />
                      </div>
                    )}
                  </article>
                );
              })}

              {isSending && (
                <div className="flex flex-col items-start" aria-live="polite">
                  <div className="text-xs text-slate-500 mb-1.5 px-1">
                    {sendingMode === 'image'
                      ? `${provider} · Creating picture…`
                      : `${provider} · Generating reply in ${language}…`}
                  </div>
                  <div className="bg-white border border-[#E2E5EC] rounded-xl px-5 py-3.5 text-sm text-slate-500 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                    {sendingMode === 'image' ? 'Creating picture…' : 'Thinking…'}
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800"
            >
              <span>{error}</span>
              {messages.length > 0 && messages[messages.length - 1].role === 'user' && (
                <button
                  type="button"
                  onClick={() => void onRetryLast()}
                  disabled={isSending}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-900 bg-white border border-red-300 rounded-lg hover:bg-red-100 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      <div className="border-t border-[#E2E5EC] bg-white px-4 sm:px-8 py-3.5 shrink-0">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto space-y-1.5">
          <div className="flex items-end gap-2.5 bg-[#FAFBFD] border border-[#D5D9E2] rounded-xl p-2 focus-within:bg-white focus-within:border-[#1E3A5F] focus-within:ring-2 focus-within:ring-[#1E3A5F]/15 transition-colors">
            <div className="flex-1 min-w-0">
              <label htmlFor="chat-composer" className="sr-only">
                Say something
              </label>
              <textarea
                ref={textareaRef}
                id="chat-composer"
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Say something..."
                disabled={isSending}
                className="w-full resize-none px-2 py-1.5 text-sm bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:opacity-60 leading-relaxed"
              />
            </div>

            <button
              type="submit"
              disabled={!draft.trim() || isSending}
              aria-label="Send message"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#172E4D] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-1"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Send</span>
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => void submitPicture()}
              disabled={!draft.trim() || isSending}
              aria-label={`Make a picture with ${provider}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-[#F5F6F8] border border-[#D5D9E2] rounded-lg hover:bg-[#EAECEF] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
            >
              <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Make a picture</span>
            </button>
            <p className="hidden sm:block text-[11px] text-slate-400 px-1">
              Press Enter to send · Shift+Enter for a new line
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
