import { useCallback, useEffect, useState } from 'react';
import { Check, Menu, Pencil, Plus, X } from 'lucide-react';
import { ChatView } from './components/ChatView';
import { HistoryView } from './components/HistoryView';
import { LoginScreen } from './components/LoginScreen';
import { Sidebar } from './components/Sidebar';
import { LANGUAGES } from './shared/constants';
import { nowUtc, validateChatTitle } from './shared/formatters';
import type {
  ChatMessage,
  ProviderName,
  SessionSummary,
  StoredMessageRow,
  WorkspaceView,
} from './types';

const STORAGE_EMAIL_KEY = 'mychat_user_email';

export default function App() {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [language, setLanguage] = useState<string>('English');
  const [provider, setProvider] = useState<ProviderName>('Gemini (free)');
  const [openaiConfigured, setOpenaiConfigured] = useState(false);

  const [view, setView] = useState<WorkspaceView>('chat');
  const [activeSessionId, setActiveSessionId] = useState<string>(() => nowUtc());
  const [sessions, setSessions] = useState<SessionSummary[]>([]);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [historyRows, setHistoryRows] = useState<StoredMessageRow[]>([]);

  const [isRestoringSession, setIsRestoringSession] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return Boolean(localStorage.getItem(STORAGE_EMAIL_KEY) || params.get('autostart') === '1');
  });
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isLoadingSession, setIsLoadingSession] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isRenamingHeader, setIsRenamingHeader] = useState(false);
  const [headerTitleDraft, setHeaderTitleDraft] = useState('');
  const [isSavingHeaderRename, setIsSavingHeaderRename] = useState(false);

  const handleLogin = useCallback(async (email: string) => {
    setIsLoggingIn(true);
    setLoginError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || 'Could not sign in.');
        localStorage.removeItem(STORAGE_EMAIL_KEY);
        return;
      }
      setUserEmail(data.email);
      setLanguage(data.language in LANGUAGES ? data.language : 'English');
      setActiveSessionId(data.sessionId);
      setSessions(data.sessions || []);
      setOpenaiConfigured(Boolean(data.openaiConfigured));
      setMessages([]);
      setChatError(null);
      localStorage.setItem(STORAGE_EMAIL_KEY, data.email);
    } catch {
      setLoginError('Unable to connect to the server. Please try again.');
    } finally {
      setIsLoggingIn(false);
      setIsRestoringSession(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const savedEmail = localStorage.getItem(STORAGE_EMAIL_KEY);
    if (savedEmail) {
      void handleLogin(savedEmail);
    } else if (params.get('autostart') === '1') {
      void handleLogin('demo@mychat.local');
    } else {
      setIsRestoringSession(false);
    }
  }, [handleLogin]);

  const fetchAllHistory = useCallback(async (email: string) => {
    setIsLoadingHistory(true);
    setHistoryError(null);
    try {
      const res = await fetch(`/api/history?email=${encodeURIComponent(email)}`);
      const data = await res.json();
      if (!res.ok) {
        setHistoryError(data.error || 'Failed to load message history.');
        return;
      }
      setHistoryRows(data.messages || []);
    } catch {
      setHistoryError('Unable to load full history right now.');
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    if (userEmail && view === 'history') {
      void fetchAllHistory(userEmail);
    }
  }, [userEmail, view, fetchAllHistory]);

  const handleLanguageChange = async (newLang: string) => {
    const prevLang = language;
    setLanguage(newLang);
    if (!userEmail) return;
    try {
      const res = await fetch('/api/users/language', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail, language: newLang }),
      });
      if (!res.ok) {
        setLanguage(prevLang);
      }
    } catch {
      setLanguage(prevLang);
    }
  };

  const handleSelectSession = async (sessionId: string) => {
    if (!userEmail) return;
    setView('chat');
    setActiveSessionId(sessionId);
    setIsRenamingHeader(false);
    setChatError(null);
    setIsLoadingSession(true);
    try {
      const res = await fetch(
        `/api/chat/history?email=${encodeURIComponent(userEmail)}&sessionId=${encodeURIComponent(sessionId)}`
      );
      const data = await res.json();
      if (res.ok) {
        setMessages(data.messages || []);
      } else {
        setChatError(data.error || 'Could not load conversation.');
      }
    } catch {
      setChatError('Unable to load conversation.');
    } finally {
      setIsLoadingSession(false);
    }
  };

  const handleRenameSession = async (sessionId: string, title: string): Promise<boolean> => {
    if (!userEmail) return false;
    const check = validateChatTitle(title);
    if (!check.valid) return false;
    try {
      const res = await fetch('/api/chat/session/rename', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userEmail,
          sessionId,
          title: check.normalized,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return false;
      }
      if (Array.isArray(data.sessions)) {
        setSessions(data.sessions);
      }
      return true;
    } catch {
      return false;
    }
  };

  const handleNewChat = () => {
    setView('chat');
    setActiveSessionId(nowUtc());
    setIsRenamingHeader(false);
    setMessages([]);
    setChatError(null);
  };

  const handleSendMessage = async (content: string) => {
    if (!userEmail) return;
    const optimisticMsg: ChatMessage = {
      ai_used: provider,
      language,
      role: 'user',
      content,
      created_at: nowUtc(),
    };
    setMessages((prev) => [...prev, optimisticMsg]);
    setIsSending(true);
    setChatError(null);

    try {
      const res = await fetch('/api/chat/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userEmail,
          sessionId: activeSessionId,
          provider,
          language,
          content,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.userMessage) {
          setMessages((prev) => [...prev.slice(0, -1), data.userMessage]);
        }
        if (data.sessions) {
          setSessions(data.sessions);
        }
        setChatError(data.error || 'Hmm, I am having trouble right now — please try again.');
        return;
      }

      setMessages((prev) => [...prev.slice(0, -1), data.userMessage, data.assistantMessage]);
      if (data.sessions) {
        setSessions(data.sessions);
      }
    } catch {
      setChatError('Network error while contacting the AI service. Please try again.');
    } finally {
      setIsSending(false);
    }
  };

  const handleRetryLast = async () => {
    if (!userEmail || isSending || messages.length === 0) return;
    const lastMessage = messages[messages.length - 1];
    if (lastMessage.role !== 'user') return;

    const alreadySaved = typeof lastMessage.id === 'number';
    setIsSending(true);
    setChatError(null);
    try {
      const res = await fetch('/api/chat/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userEmail,
          sessionId: activeSessionId,
          provider,
          language,
          content: alreadySaved ? '' : lastMessage.content,
          retryLastUserMessage: alreadySaved,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (!alreadySaved && data.userMessage) {
          setMessages((prev) => [...prev.slice(0, -1), data.userMessage]);
        }
        setChatError(data.error || 'Retry failed. Please check your connection or API key.');
        return;
      }
      if (alreadySaved) {
        setMessages((prev) => [...prev, data.assistantMessage]);
      } else {
        setMessages((prev) => [...prev.slice(0, -1), data.userMessage, data.assistantMessage]);
      }
      if (data.sessions) {
        setSessions(data.sessions);
      }
    } catch {
      setChatError('Network error while retrying.');
    } finally {
      setIsSending(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem(STORAGE_EMAIL_KEY);
    setUserEmail(null);
    setMessages([]);
    setSessions([]);
    setHistoryRows([]);
    setView('chat');
    setChatError(null);
  };

  if (isRestoringSession && !userEmail) {
    return (
      <main className="min-h-screen bg-[#F5F6F8] text-slate-900 flex items-center justify-center p-6">
        <p className="text-sm text-slate-600">Loading your MyChat workspace…</p>
      </main>
    );
  }

  if (!userEmail) {
    return (
      <LoginScreen
        onLogin={handleLogin}
        isLoading={isLoggingIn}
        serverError={loginError}
      />
    );
  }

  const activeSession = sessions.find((s) => s.session_id === activeSessionId);
  const activeChatTitle = activeSession?.preview || 'New conversation';

  const startHeaderRename = () => {
    setHeaderTitleDraft(activeChatTitle);
    setIsRenamingHeader(true);
  };

  const submitHeaderRename = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateChatTitle(headerTitleDraft);
    if (!check.valid) return;
    setIsSavingHeaderRename(true);
    const ok = await handleRenameSession(activeSessionId, check.normalized);
    setIsSavingHeaderRename(false);
    if (ok) {
      setIsRenamingHeader(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F6F8] text-slate-900 flex">
      <Sidebar
        email={userEmail}
        provider={provider}
        onProviderChange={setProvider}
        language={language}
        onLanguageChange={handleLanguageChange}
        view={view}
        onViewChange={(nextView) => {
          setView(nextView);
          setIsRenamingHeader(false);
        }}
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={(id) => void handleSelectSession(id)}
        onRenameSession={handleRenameSession}
        onNewChat={handleNewChat}
        onLogout={handleLogout}
        openaiConfigured={openaiConfigured}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 h-screen">
        <header className="h-14 bg-white border-b border-[#E2E5EC] px-4 sm:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            {view === 'chat' ? (
              <div className="flex items-center gap-2 text-sm min-w-0 flex-1">
                {isRenamingHeader ? (
                  <form onSubmit={(e) => void submitHeaderRename(e)} className="flex items-center gap-1.5 min-w-0 flex-1 max-w-sm">
                    <label htmlFor="rename-active-chat-input" className="sr-only">
                      Rename active chat
                    </label>
                    <input
                      id="rename-active-chat-input"
                      type="text"
                      autoFocus
                      maxLength={100}
                      value={headerTitleDraft}
                      disabled={isSavingHeaderRename}
                      onChange={(e) => setHeaderTitleDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.preventDefault();
                          setIsRenamingHeader(false);
                        }
                      }}
                      className="flex-1 min-w-0 px-2.5 py-1 text-sm bg-[#FAFBFD] border border-[#D5D9E2] rounded-md text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                    />
                    <button
                      type="submit"
                      disabled={isSavingHeaderRename || !headerTitleDraft.trim()}
                      aria-label="Save active chat name"
                      className="p-1.5 text-[#1E3A5F] hover:bg-[#F0F2F5] rounded-md disabled:opacity-50 shrink-0"
                    >
                      <Check className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={isSavingHeaderRename}
                      onClick={() => setIsRenamingHeader(false)}
                      aria-label="Cancel renaming active chat"
                      className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-[#F0F2F5] rounded-md shrink-0"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </form>
                ) : (
                  <>
                    <h1 className="font-semibold text-slate-900 truncate max-w-[160px] sm:max-w-xs" title={activeChatTitle}>
                      {activeChatTitle}
                    </h1>
                    <button
                      type="button"
                      onClick={startHeaderRename}
                      aria-label="Rename active chat"
                      title="Rename active chat"
                      className="p-1 text-slate-400 hover:text-[#1E3A5F] hover:bg-[#F0F2F5] rounded-md transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                      /
                    </span>
                    <span className="hidden sm:inline text-slate-600 truncate">
                      {language} · {provider}
                    </span>
                  </>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm min-w-0">
                <h1 className="font-semibold text-slate-900 whitespace-nowrap">
                  Full History
                </h1>
                <span className="text-slate-300" aria-hidden="true">
                  /
                </span>
                <span className="text-slate-600 truncate">
                  {language} · {provider}
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-[#D5D9E2] rounded-lg hover:bg-[#FAFBFD] transition-colors whitespace-nowrap shrink-0 shadow-[0_1px_2px_rgba(15,23,42,0.03)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>New chat</span>
          </button>
        </header>

        {view === 'chat' ? (
          <ChatView
            messages={messages}
            language={language}
            provider={provider}
            isSending={isSending}
            isLoadingSession={isLoadingSession}
            error={chatError}
            onSendMessage={handleSendMessage}
            onRetryLast={handleRetryLast}
          />
        ) : (
          <HistoryView
            rows={historyRows}
            isLoading={isLoadingHistory}
            error={historyError}
            onStartChat={() => setView('chat')}
          />
        )}
      </div>
    </div>
  );
}
