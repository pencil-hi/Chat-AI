import React, { useState } from 'react';
import { Check, History, LogOut, MessageSquare, Pencil, Plus, Settings, Trash2, X } from 'lucide-react';
import { LANGUAGES, LANGUAGE_KEYS, PROVIDERS } from '../shared/constants';
import { displayTime, validateChatTitle } from '../shared/formatters';
import type { ProviderName, SessionSummary, WorkspaceView } from '../types';
import { UserAvatar } from './UserAvatar';

interface SidebarProps {
  email: string;
  displayName: string;
  photoUrl: string;
  onOpenProfileSettings: () => void;
  provider: ProviderName;
  onProviderChange: (provider: ProviderName) => void;
  language: string;
  onLanguageChange: (language: string) => void;
  view: WorkspaceView;
  onViewChange: (view: WorkspaceView) => void;
  sessions: SessionSummary[];
  activeSessionId: string;
  onSelectSession: (sessionId: string) => void;
  onRenameSession: (sessionId: string, title: string) => Promise<boolean>;
  onDeleteSession: (sessionId: string) => Promise<boolean>;
  onNewChat: () => void;
  onLogout: () => void;
  openaiConfigured: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  email,
  displayName,
  photoUrl,
  onOpenProfileSettings,
  provider,
  onProviderChange,
  language,
  onLanguageChange,
  view,
  onViewChange,
  sessions,
  activeSessionId,
  onSelectSession,
  onRenameSession,
  onDeleteSession,
  onNewChat,
  onLogout,
  openaiConfigured,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const [isSavingRename, setIsSavingRename] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const startRename = (session: SessionSummary) => {
    setConfirmDeleteId(null);
    setDeleteError(null);
    setEditingSessionId(session.session_id);
    setEditTitle(session.preview);
    setRenameError(null);
  };

  const cancelRename = () => {
    setEditingSessionId(null);
    setEditTitle('');
    setRenameError(null);
  };

  const submitRename = async (e: React.FormEvent, sessionId: string) => {
    e.preventDefault();
    const check = validateChatTitle(editTitle);
    if (!check.valid) {
      setRenameError(check.error || 'Chat name cannot be empty.');
      return;
    }
    setIsSavingRename(true);
    setRenameError(null);
    const ok = await onRenameSession(sessionId, check.normalized);
    setIsSavingRename(false);
    if (ok) {
      setEditingSessionId(null);
      setEditTitle('');
    } else {
      setRenameError('Could not rename chat. Please try again.');
    }
  };

  const startDelete = (sessionId: string) => {
    cancelRename();
    setConfirmDeleteId(sessionId);
    setDeleteError(null);
  };

  const confirmDelete = async (sessionId: string) => {
    setIsDeletingId(sessionId);
    setDeleteError(null);
    const ok = await onDeleteSession(sessionId);
    setIsDeletingId(null);
    if (ok) {
      setConfirmDeleteId(null);
    } else {
      setDeleteError('Could not delete chat. Please try again.');
    }
  };

  const sidebarBody = (
    <div className="flex flex-col h-full bg-[#F0F2F5] border-r border-[#E2E5EC] w-72 shrink-0">
      <div className="flex items-center justify-between px-5 h-14 border-b border-[#E2E5EC] shrink-0">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
          MyChat
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-2 -mr-2 text-slate-500 hover:text-slate-900 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-4 space-y-5 overflow-y-auto flex-1">
        <button
          type="button"
          onClick={() => {
            onOpenProfileSettings();
            onCloseMobile();
          }}
          aria-label="Open account settings"
          className="w-full flex items-center gap-3 p-2.5 bg-white border border-[#E2E5EC] hover:border-[#1E3A5F]/40 hover:bg-[#FAFBFD] rounded-xl text-left transition-colors shadow-[0_1px_2px_rgba(15,23,42,0.03)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
        >
          <UserAvatar photoUrl={photoUrl} displayName={displayName} email={email} size="md" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900 truncate">
              {displayName || email}
            </p>
            <p className="text-xs text-slate-500 truncate" title={email}>
              {displayName ? email : 'Profile & sign-in settings'}
            </p>
          </div>
          <Settings className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
        </button>

        <nav aria-label="Workspace views" className="space-y-1">
          <p className="text-xs font-medium text-slate-500 mb-1.5">View</p>
          <button
            type="button"
            onClick={() => {
              onViewChange('chat');
              onCloseMobile();
            }}
            aria-current={view === 'chat' ? 'page' : undefined}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
              view === 'chat'
                ? 'bg-white text-[#1E3A5F] border border-[#E2E5EC] shadow-[0_1px_2px_rgba(15,23,42,0.04)]'
                : 'text-slate-700 border border-transparent hover:bg-white/60 hover:text-slate-900'
            }`}
          >
            <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Chat</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onViewChange('history');
              onCloseMobile();
            }}
            aria-current={view === 'history' ? 'page' : undefined}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
              view === 'history'
                ? 'bg-white text-[#1E3A5F] border border-[#E2E5EC] shadow-[0_1px_2px_rgba(15,23,42,0.04)]'
                : 'text-slate-700 border border-transparent hover:bg-white/60 hover:text-slate-900'
            }`}
          >
            <History className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Full History</span>
          </button>
        </nav>

        <div className="border-t border-[#E2E5EC] pt-4 space-y-4">
          <div>
            <label
              htmlFor="ai-brain-select"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              AI brain
            </label>
            <select
              id="ai-brain-select"
              value={provider}
              onChange={(e) => onProviderChange(e.target.value as ProviderName)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#D5D9E2] rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
            >
              {PROVIDERS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="language-select"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Language
            </label>
            <select
              id="language-select"
              value={language}
              onChange={(e) => onLanguageChange(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#D5D9E2] rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
            >
              {LANGUAGE_KEYS.map((lang) => (
                <option key={lang} value={lang}>
                  {lang} — {LANGUAGES[lang]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="border-t border-[#E2E5EC] pt-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Conversations</span>
            <button
              type="button"
              onClick={() => {
                onNewChat();
                onCloseMobile();
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:text-[#172E4D] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] rounded px-1.5 py-1"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>New chat</span>
            </button>
          </div>

          {sessions.length === 0 ? (
            <p className="text-xs text-slate-500 py-1">
              Your active session will appear here after your first message.
            </p>
          ) : (
            <ul className="space-y-1">
              {sessions.map((s) => {
                const isActive = view === 'chat' && s.session_id === activeSessionId;
                const isEditing = editingSessionId === s.session_id;
                const isConfirmingDelete = confirmDeleteId === s.session_id;

                if (isConfirmingDelete) {
                  const deleting = isDeletingId === s.session_id;
                  return (
                    <li
                      key={s.session_id}
                      className="p-2.5 bg-white border border-red-200 rounded-lg shadow-2xs space-y-2"
                    >
                      <p className="text-xs font-medium text-slate-800 truncate" title={s.preview}>
                        Delete &ldquo;{s.preview}&rdquo;?
                      </p>
                      {deleteError && (
                        <p role="alert" className="text-[11px] text-red-600">
                          {deleteError}
                        </p>
                      )}
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={deleting}
                          onClick={() => {
                            setConfirmDeleteId(null);
                            setDeleteError(null);
                          }}
                          className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-[#F0F2F5] rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={deleting}
                          onClick={() => void confirmDelete(s.session_id)}
                          className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                        >
                          {deleting ? 'Deleting...' : 'Delete'}
                        </button>
                      </div>
                    </li>
                  );
                }

                if (isEditing) {
                  return (
                    <li key={s.session_id} className="p-1.5 bg-white border border-[#D5D9E2] rounded-lg shadow-2xs">
                      <form onSubmit={(e) => void submitRename(e, s.session_id)} className="space-y-1.5">
                        <label htmlFor={`rename-chat-${s.session_id}`} className="sr-only">
                          New chat name
                        </label>
                        <div className="flex items-center gap-1">
                          <input
                            id={`rename-chat-${s.session_id}`}
                            type="text"
                            autoFocus
                            maxLength={100}
                            value={editTitle}
                            disabled={isSavingRename}
                            onChange={(e) => {
                              setEditTitle(e.target.value);
                              if (renameError) setRenameError(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                e.preventDefault();
                                cancelRename();
                              }
                            }}
                            className="flex-1 min-w-0 px-2 py-1 text-xs bg-[#FAFBFD] border border-[#D5D9E2] rounded text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                          />
                          <button
                            type="submit"
                            disabled={isSavingRename}
                            aria-label="Save chat name"
                            className="p-1.5 text-[#1E3A5F] hover:bg-[#F0F2F5] rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] shrink-0"
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={isSavingRename}
                            onClick={cancelRename}
                            aria-label="Cancel rename"
                            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-[#F0F2F5] rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] shrink-0"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        {renameError && (
                          <p role="alert" className="text-[11px] text-red-600 px-0.5">
                            {renameError}
                          </p>
                        )}
                      </form>
                    </li>
                  );
                }

                return (
                  <li key={s.session_id}>
                    <div
                      className={`flex items-center gap-0.5 rounded-lg transition-colors border ${
                        isActive
                          ? 'bg-white text-slate-900 border-[#E2E5EC] shadow-[0_1px_2px_rgba(15,23,42,0.04)]'
                          : 'text-slate-700 border-transparent hover:bg-white/60 hover:text-slate-900'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSession(s.session_id);
                          onCloseMobile();
                        }}
                        className="flex-1 min-w-0 text-left px-2.5 py-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
                      >
                        <p className="text-xs font-medium truncate">{s.preview}</p>
                        <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                          {displayTime(s.last_message_at)} UTC · {s.message_count}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => startRename(s)}
                        aria-label={`Rename chat "${s.preview}"`}
                        title="Rename chat"
                        className="p-1.5 text-slate-400 hover:text-[#1E3A5F] hover:bg-[#F0F2F5] rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] shrink-0"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => startDelete(s.session_id)}
                        aria-label={`Delete chat "${s.preview}"`}
                        title="Delete chat"
                        className="p-1.5 mr-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <div className="p-4 border-t border-[#E2E5EC] shrink-0">
        <button
          type="button"
          onClick={onLogout}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-[#D5D9E2] rounded-lg hover:bg-[#FAFBFD] hover:text-slate-900 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex h-screen sticky top-0">{sidebarBody}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/30"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 h-full">{sidebarBody}</aside>
        </div>
      )}
    </>
  );
}
