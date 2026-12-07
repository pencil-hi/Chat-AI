import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw, Send } from 'lucide-react';
import { displayTime } from '../shared/formatters';
import type { ChatMessage, ProviderName } from '../types';

interface ChatViewProps {
  messages: ChatMessage[];
  language: string;
  provider: ProviderName;
  isSending: boolean;
  isLoadingSession: boolean;
  error: string | null;
  onSendMessage: (content: string) => Promise<void>;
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
  isLoadingSession,
  error,
  onSendMessage,
  onRetryLast,
}: ChatViewProps) {
  const [draft, setDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isSending]);

  const submitDraft = async () => {
    const trimmed = draft.trim();
    if (!trimmed || isSending) return;
    setDraft('');
    await onSendMessage(trimmed);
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
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6">
        <div className="max-w-3xl mx-auto space-y-6">
          {isLoadingSession ? (
            <div className="space-y-4 py-4" aria-label="Loading conversation">
              <div className="h-16 bg-zinc-100 rounded-lg animate-pulse" />
              <div className="h-24 bg-zinc-100 rounded-lg animate-pulse" />
            </div>
          ) : messages.length === 0 ? (
            <div className="py-10 sm:py-16 space-y-8">
              <div className="space-y-2 max-w-xl">
                <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                  Start a conversation
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Responses are configured for <span className="font-medium text-slate-900">{language}</span> using <span className="font-medium text-slate-900">{provider}</span>. Every message is logged with its UTC timestamp to your history record.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={isSending}
                    onClick={() => void onSendMessage(prompt)}
                    className="text-left p-4 bg-white border border-zinc-200 rounded-xl text-sm text-slate-800 hover:border-zinc-300 hover:bg-zinc-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-5" role="log" aria-label="Chat messages">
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

                    <div
                      className={`max-w-[88%] sm:max-w-[78%] rounded-xl px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap break-words ${
                        isUser
                          ? 'bg-blue-600 text-white'
                          : 'bg-white border border-zinc-200 text-slate-900'
                      }`}
                    >
                      {msg.content}
                    </div>
                  </article>
                );
              })}

              {isSending && (
                <div className="flex flex-col items-start" aria-live="polite">
                  <div className="text-xs text-slate-500 mb-1.5 px-1">
                    {provider} · Generating reply in {language}…
                  </div>
                  <div className="bg-white border border-zinc-200 rounded-xl px-4 py-3 text-sm text-slate-500">
                    Thinking…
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

      <div className="border-t border-zinc-200 bg-white px-4 sm:px-8 py-3.5 shrink-0">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto flex items-end gap-3">
          <div className="flex-1">
            <label htmlFor="chat-composer" className="sr-only">
              Say something
            </label>
            <textarea
              id="chat-composer"
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Say something..."
              disabled={isSending}
              className="w-full resize-none px-3.5 py-2.5 text-sm bg-zinc-50 border border-zinc-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 disabled:opacity-60"
            />
          </div>

          <button
            type="submit"
            disabled={!draft.trim() || isSending}
            aria-label="Send message"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
