import { useCallback, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  linkWithCredential,
  linkWithPopup,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  unlink,
  updateProfile,
  type User,
} from 'firebase/auth';
import { Check, Menu, Pencil, Plus, Trash2, X } from 'lucide-react';
import { ChatView } from './components/ChatView';
import { HistoryView } from './components/HistoryView';
import {
  LoginScreen,
  type AuthProviderKind,
  type EmailAuthMode,
} from './components/LoginScreen';
import {
  ProfileSettingsModal,
  type AuthProviderId,
  type LinkableOAuthProvider,
} from './components/ProfileSettingsModal';
import { Sidebar } from './components/Sidebar';
import { UserAvatar } from './components/UserAvatar';
import { appleProvider, auth, googleProvider } from './firebase';
import {
  ensureUserProfile,
  loadAllUserHistory,
  loadSessionMessages,
  loadUserSessions,
  migrateLegacySqliteChats,
  renameUserSession,
  saveSessionMessage,
  softDeleteUserSession,
  updateUserLanguage,
  updateUserProfileSettings,
} from './services/chatStore';
import { LANGUAGES } from './shared/constants';
import {
  getLinkedProviders,
  makeSessionId,
  nowUtc,
  validateChatTitle,
  type LinkedProviderStatus,
} from './shared/formatters';
import type {
  ChatMessage,
  ProviderName,
  SessionSummary,
  StoredMessageRow,
  WorkspaceView,
} from './types';

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [language, setLanguage] = useState<string>('English');
  const [provider, setProvider] = useState<ProviderName>('Gemini');
  const [openaiConfigured, setOpenaiConfigured] = useState(false);

  const [view, setView] = useState<WorkspaceView>('chat');
  const [activeSessionId, setActiveSessionId] = useState<string>(() => makeSessionId());
  const [sessions, setSessions] = useState<SessionSummary[]>([]);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [historyRows, setHistoryRows] = useState<StoredMessageRow[]>([]);

  const [isLoadingWorkspace, setIsLoadingWorkspace] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [linkedProviders, setLinkedProviders] = useState<LinkedProviderStatus>({
    google: false,
    apple: false,
    password: false,
  });
  const [isProfileSettingsOpen, setIsProfileSettingsOpen] = useState(false);
  const [loadingProvider, setLoadingProvider] = useState<AuthProviderKind | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isLoadingSession, setIsLoadingSession] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isRenamingHeader, setIsRenamingHeader] = useState(false);
  const [headerTitleDraft, setHeaderTitleDraft] = useState('');
  const [isSavingHeaderRename, setIsSavingHeaderRename] = useState(false);
  const [isConfirmingHeaderDelete, setIsConfirmingHeaderDelete] = useState(false);
  const [isDeletingHeader, setIsDeletingHeader] = useState(false);

  useEffect(() => {
    fetch('/api/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.openaiConfigured === 'boolean') {
          setOpenaiConfigured(data.openaiConfigured);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setFirebaseUser(null);
        setDisplayName('');
        setPhotoUrl('');
        setLinkedProviders({ google: false, apple: false, password: false });
        setIsProfileSettingsOpen(false);
        setSessions([]);
        setMessages([]);
        setHistoryRows([]);
        setIsLoadingWorkspace(false);
        setAuthReady(true);
        return;
      }

      const resolvedEmail = (
        user.email ||
        user.providerData.find((p) => p.email)?.email ||
        ''
      ).trim();
      const isAppleOAuth = user.providerData.some((p) => p.providerId === 'apple.com');

      if (!resolvedEmail || (!user.emailVerified && !isAppleOAuth)) {
        await sendEmailVerification(user).catch(() => {});
        setLoginNotice(
          resolvedEmail
            ? `Verification link sent to ${resolvedEmail}. Please verify your email in your inbox, then sign in.`
            : null
        );
        setLoginError(
          resolvedEmail
            ? null
            : 'A verified email address is required to save chats securely.'
        );
        await signOut(auth).catch(() => {});
        setFirebaseUser(null);
        setAuthReady(true);
        return;
      }

      setFirebaseUser(user);
      setLinkedProviders(getLinkedProviders(user.providerData));
      setIsLoadingWorkspace(true);
      setLoginError(null);
      setLoginNotice(null);
      try {
        const profile = await ensureUserProfile(user);
        let currentSessions = await loadUserSessions(user.uid);
        const migrated = await migrateLegacySqliteChats(user.uid, resolvedEmail, currentSessions);
        if (migrated.imported) {
          currentSessions = await loadUserSessions(user.uid);
          if (migrated.language && migrated.language in LANGUAGES && profile.language === 'English') {
            await updateUserLanguage(user.uid, migrated.language);
            profile.language = migrated.language;
          }
        }
        setLanguage(profile.language);
        setDisplayName(profile.displayName);
        setPhotoUrl(profile.photoUrl);
        setSessions(currentSessions);
        setActiveSessionId(makeSessionId());
        setMessages([]);
        setChatError(null);
      } catch {
        setLoginError('Unable to load your saved cloud workspace right now. Please try again.');
      } finally {
        setIsLoadingWorkspace(false);
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  const handleProviderLogin = async (kind: 'google' | 'apple') => {
    setLoadingProvider(kind);
    setLoginError(null);
    setLoginNotice(null);
    const selectedProvider = kind === 'apple' ? appleProvider : googleProvider;
    const label = kind === 'apple' ? 'Apple' : 'Google';

    try {
      await signInWithPopup(auth, selectedProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setLoginError(null);
      } else if (code === 'auth/popup-blocked') {
        setLoginError('Pop-up was blocked by your browser. Please allow pop-ups and try again.');
      } else if (code === 'auth/operation-not-allowed') {
        setLoginError(
          `${label} sign-in is not enabled in Firebase Authentication yet. Enable it under Authentication > Sign-in method in the Firebase console.`
        );
      } else if (code === 'auth/account-exists-with-different-credential') {
        setLoginError(
          'An account with this email already exists using a different sign-in provider. Please sign in with the provider you used previously.'
        );
      } else {
        setLoginError(`${label} sign-in failed. Please try again.`);
      }
    } finally {
      setLoadingProvider(null);
    }
  };

  const handleEmailAuth = async (mode: EmailAuthMode, email: string, password: string) => {
    setLoadingProvider('email');
    setLoginError(null);
    setLoginNotice(null);
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        await sendEmailVerification(cred.user).catch(() => {});
        await signOut(auth).catch(() => {});
        setLoginNotice(
          `Account created! We sent a verification link to ${email}. Click the link in your inbox, then sign in.`
        );
      } else {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        if (!cred.user.emailVerified) {
          await sendEmailVerification(cred.user).catch(() => {});
          await signOut(auth).catch(() => {});
          setLoginNotice(
            `Please verify your email first. We sent a fresh verification link to ${email}.`
          );
        }
      }
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setLoginError(
          'Email/Password sign-in is not enabled in Firebase Authentication yet. Enable Email/Password under Authentication > Sign-in method in the Firebase console.'
        );
      } else if (code === 'auth/email-already-in-use') {
        setLoginError('An account with this email already exists. Switch to Sign in instead.');
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setLoginError('Incorrect email or password. Please check your details and try again.');
      } else if (code === 'auth/weak-password') {
        setLoginError('Password must be at least 6 characters.');
      } else if (code === 'auth/too-many-requests') {
        setLoginError('Too many sign-in attempts. Please wait a moment and try again.');
      } else if (code === 'auth/invalid-email') {
        setLoginError('Please enter a valid email address.');
      } else {
        setLoginError('Email sign-in failed. Please try again.');
      }
    } finally {
      setLoadingProvider(null);
    }
  };

  const handlePasswordReset = async (email: string) => {
    setLoadingProvider('email');
    setLoginError(null);
    setLoginNotice(null);
    try {
      await sendPasswordResetEmail(auth, email);
      setLoginNotice(`Password reset link sent to ${email}. Check your inbox.`);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setLoginError(
          'Email/Password sign-in is not enabled in Firebase Authentication yet. Enable Email/Password under Authentication > Sign-in method in the Firebase console.'
        );
      } else {
        setLoginError('Unable to send password reset email. Check the address and try again.');
      }
    } finally {
      setLoadingProvider(null);
    }
  };

  const fetchAllHistory = useCallback(async (user: User) => {
    setIsLoadingHistory(true);
    setHistoryError(null);
    const resolvedEmail =
      user.email || user.providerData.find((p) => p.email)?.email || '';
    try {
      const rows = await loadAllUserHistory(user.uid, resolvedEmail);
      setHistoryRows(rows);
    } catch {
      setHistoryError('Unable to load full history right now.');
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && firebaseUser && view === 'history') {
      void fetchAllHistory(firebaseUser);
    }
  }, [authReady, firebaseUser, view, fetchAllHistory]);

  const handleLanguageChange = async (newLang: string) => {
    const prevLang = language;
    setLanguage(newLang);
    if (!firebaseUser) return;
    try {
      await updateUserLanguage(firebaseUser.uid, newLang);
    } catch {
      setLanguage(prevLang);
    }
  };

  const handleSelectSession = async (sessionId: string) => {
    if (!firebaseUser) return;
    setView('chat');
    setActiveSessionId(sessionId);
    setIsRenamingHeader(false);
    setIsConfirmingHeaderDelete(false);
    setChatError(null);
    setIsLoadingSession(true);
    try {
      const loaded = await loadSessionMessages(firebaseUser.uid, sessionId);
      setMessages(loaded);
    } catch {
      setChatError('Unable to load conversation from cloud storage.');
    } finally {
      setIsLoadingSession(false);
    }
  };

  const handleRenameSession = async (sessionId: string, title: string): Promise<boolean> => {
    if (!firebaseUser) return false;
    const check = validateChatTitle(title);
    if (!check.valid) return false;
    const existingSession = sessions.find((s) => s.session_id === sessionId) || null;
    try {
      const updated = await renameUserSession(
        firebaseUser.uid,
        sessionId,
        existingSession,
        check.normalized
      );
      setSessions((prev) => {
        const idx = prev.findIndex((s) => s.session_id === updated.session_id);
        if (idx === -1) {
          return [updated, ...prev].slice(0, 25);
        }
        const next = [...prev];
        next[idx] = updated;
        return next;
      });
      return true;
    } catch {
      return false;
    }
  };

  const handleDeleteSession = async (sessionId: string): Promise<boolean> => {
    if (!firebaseUser) return false;
    try {
      await softDeleteUserSession(firebaseUser.uid, sessionId);
      setSessions((prev) => prev.filter((s) => s.session_id !== sessionId));
      setHistoryRows((prev) => prev.filter((r) => r.session_id !== sessionId));
      if (sessionId === activeSessionId) {
        setActiveSessionId(makeSessionId());
        setIsRenamingHeader(false);
        setIsConfirmingHeaderDelete(false);
        setMessages([]);
        setChatError(null);
      }
      return true;
    } catch {
      return false;
    }
  };

  const handleNewChat = () => {
    setView('chat');
    setActiveSessionId(makeSessionId());
    setIsRenamingHeader(false);
    setIsConfirmingHeaderDelete(false);
    setMessages([]);
    setChatError(null);
  };

  const upsertSessionInList = (updatedSession: SessionSummary) => {
    setSessions((prev) => {
      const others = prev.filter((s) => s.session_id !== updatedSession.session_id);
      return [updatedSession, ...others].slice(0, 25);
    });
  };

  const requestModelCompletion = async (
    historyTurns: Array<{ role: 'user' | 'assistant'; content: string }>
  ): Promise<{ reply: string; aiUsed: string }> => {
    const res = await fetch('/api/chat/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        history: historyTurns,
        provider,
        language,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Hmm, I am having trouble right now — please try again.');
    }
    return {
      reply: String(data.reply || ''),
      aiUsed: String(data.aiUsed || provider),
    };
  };

  const handleSendMessage = async (content: string) => {
    if (!firebaseUser) return;
    const userTimestamp = nowUtc();
    const userSeq = Date.now() * 1000;
    const optimisticMsg: ChatMessage = {
      ai_used: provider,
      language,
      role: 'user',
      content,
      created_at: userTimestamp,
      seq: userSeq,
    };
    const priorHistory = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, optimisticMsg]);
    setIsSending(true);
    setChatError(null);

    let sessionAfterUser: SessionSummary | null =
      sessions.find((s) => s.session_id === activeSessionId) || null;

    try {
      const userSave = await saveSessionMessage({
        uid: firebaseUser.uid,
        sessionId: activeSessionId,
        existingSession: sessionAfterUser,
        role: 'user',
        aiUsed: provider,
        language,
        content,
        createdAtIso: userTimestamp,
        seq: userSeq,
      });
      sessionAfterUser = userSave.updatedSession;
      upsertSessionInList(sessionAfterUser);
      setMessages((prev) => [...prev.slice(0, -1), userSave.savedMessage]);

      const { reply, aiUsed } = await requestModelCompletion([
        ...priorHistory,
        { role: 'user', content },
      ]);

      const assistantTimestamp = nowUtc();
      const assistantSeq = Math.max(Date.now() * 1000, userSeq + 1);
      const assistantSave = await saveSessionMessage({
        uid: firebaseUser.uid,
        sessionId: activeSessionId,
        existingSession: sessionAfterUser,
        role: 'assistant',
        aiUsed,
        language,
        content: reply,
        createdAtIso: assistantTimestamp,
        seq: assistantSeq,
      });
      upsertSessionInList(assistantSave.updatedSession);
      setMessages((prev) => [...prev, assistantSave.savedMessage]);
    } catch (err) {
      setChatError(
        err instanceof Error
          ? err.message
          : 'Network error while contacting the AI service. Please try again.'
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleRetryLast = async () => {
    if (!firebaseUser || isSending || messages.length === 0) return;
    const lastMessage = messages[messages.length - 1];
    if (lastMessage.role !== 'user') return;

    const alreadySaved = Boolean(lastMessage.id);
    setIsSending(true);
    setChatError(null);

    let currentSession: SessionSummary | null =
      sessions.find((s) => s.session_id === activeSessionId) || null;

    try {
      const lastSeq = lastMessage.seq ?? Date.now() * 1000;
      if (!alreadySaved) {
        const userSave = await saveSessionMessage({
          uid: firebaseUser.uid,
          sessionId: activeSessionId,
          existingSession: currentSession,
          role: 'user',
          aiUsed: provider,
          language,
          content: lastMessage.content,
          createdAtIso: lastMessage.created_at || nowUtc(),
          seq: lastSeq,
        });
        currentSession = userSave.updatedSession;
        upsertSessionInList(currentSession);
        setMessages((prev) => [...prev.slice(0, -1), userSave.savedMessage]);
      }

      const historyTurns = messages.map((m) => ({ role: m.role, content: m.content }));
      const { reply, aiUsed } = await requestModelCompletion(historyTurns);
      const assistantTimestamp = nowUtc();
      const assistantSeq = Math.max(Date.now() * 1000, lastSeq + 1);
      const assistantSave = await saveSessionMessage({
        uid: firebaseUser.uid,
        sessionId: activeSessionId,
        existingSession: currentSession,
        role: 'assistant',
        aiUsed,
        language,
        content: reply,
        createdAtIso: assistantTimestamp,
        seq: assistantSeq,
      });
      upsertSessionInList(assistantSave.updatedSession);
      setMessages((prev) => [...prev, assistantSave.savedMessage]);
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : 'Retry failed. Please check your connection or API key.'
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleSaveProfileSettings = async (next: { displayName: string; photoUrl: string }) => {
    const currentUser = auth.currentUser || firebaseUser;
    if (!currentUser) {
      throw new Error('You must be signed in to update your profile.');
    }
    const saved = await updateUserProfileSettings(currentUser.uid, next);
    const shouldUpdateAuthPhoto =
      saved.photoUrl === '' ||
      (saved.photoUrl.startsWith('https://') && saved.photoUrl.length <= 2000);
    await updateProfile(currentUser, {
      displayName: saved.displayName,
      ...(shouldUpdateAuthPhoto ? { photoURL: saved.photoUrl } : {}),
    }).catch(() => {});
    setDisplayName(saved.displayName);
    setPhotoUrl(saved.photoUrl);
  };

  const handleLinkOAuthProvider = async (kind: LinkableOAuthProvider) => {
    const currentUser = auth.currentUser || firebaseUser;
    if (!currentUser) {
      throw new Error('Please sign in first.');
    }
    const selectedProvider = kind === 'apple' ? appleProvider : googleProvider;
    const label = kind === 'apple' ? 'Apple' : 'Google';
    try {
      const result = await linkWithPopup(currentUser, selectedProvider);
      await result.user.reload().catch(() => {});
      const refreshed = auth.currentUser || result.user;
      setFirebaseUser(refreshed);
      setLinkedProviders(getLinkedProviders(refreshed.providerData));
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        throw new Error(`${label} sign-in window was closed before linking finished.`);
      }
      if (code === 'auth/popup-blocked') {
        throw new Error('Pop-up was blocked by your browser. Allow pop-ups and try again.');
      }
      if (code === 'auth/credential-already-in-use') {
        throw new Error(
          `That ${label} account is already linked to another MyChat account.`
        );
      }
      if (code === 'auth/provider-already-linked') {
        setLinkedProviders(getLinkedProviders(currentUser.providerData));
        throw new Error(`${label} is already linked to your account.`);
      }
      if (code === 'auth/requires-recent-login') {
        throw new Error('For your security, please sign out and sign back in before linking a new sign-in method.');
      }
      if (code === 'auth/operation-not-allowed') {
        throw new Error(
          `${label} sign-in is not enabled in Firebase Authentication yet. Enable it under Authentication > Sign-in method in the Firebase console.`
        );
      }
      throw new Error(`Could not link ${label}. Please try again.`);
    }
  };

  const handleLinkEmailPassword = async (emailInput: string, passwordInput: string) => {
    const currentUser = auth.currentUser || firebaseUser;
    if (!currentUser) {
      throw new Error('Please sign in first.');
    }
    try {
      const credential = EmailAuthProvider.credential(emailInput, passwordInput);
      const result = await linkWithCredential(currentUser, credential);
      if (!result.user.emailVerified) {
        await sendEmailVerification(result.user).catch(() => {});
      }
      await result.user.reload().catch(() => {});
      const refreshed = auth.currentUser || result.user;
      setFirebaseUser(refreshed);
      setLinkedProviders(getLinkedProviders(refreshed.providerData));
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use') {
        throw new Error('That email address is already linked to another account.');
      }
      if (code === 'auth/provider-already-linked') {
        setLinkedProviders(getLinkedProviders(currentUser.providerData));
        throw new Error('Email & Password sign-in is already linked to your account.');
      }
      if (code === 'auth/requires-recent-login') {
        throw new Error('For your security, please sign out and sign back in before linking email sign-in.');
      }
      if (code === 'auth/weak-password') {
        throw new Error('Password must be at least 6 characters.');
      }
      if (code === 'auth/invalid-email') {
        throw new Error('Please enter a valid email address.');
      }
      if (code === 'auth/operation-not-allowed') {
        throw new Error(
          'Email/Password sign-in is not enabled in Firebase Authentication yet. Enable it under Authentication > Sign-in method in the Firebase console.'
        );
      }
      throw new Error('Could not link Email & Password sign-in. Please try again.');
    }
  };

  const handleUnlinkProvider = async (providerId: AuthProviderId) => {
    const currentUser = auth.currentUser || firebaseUser;
    if (!currentUser) {
      throw new Error('Please sign in first.');
    }
    if (currentUser.providerData.length <= 1) {
      throw new Error('Keep at least one sign-in method linked so you can access your account.');
    }
    try {
      const updatedUser = await unlink(currentUser, providerId);
      await updatedUser.reload().catch(() => {});
      const refreshed = auth.currentUser || updatedUser;
      setFirebaseUser(refreshed);
      setLinkedProviders(getLinkedProviders(refreshed.providerData));
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/requires-recent-login') {
        throw new Error('Please sign out and sign back in before unlinking a sign-in method.');
      }
      throw new Error('Could not unlink that sign-in method right now.');
    }
  };

  const handleLogout = async () => {
    await signOut(auth).catch(() => {});
    setFirebaseUser(null);
    setDisplayName('');
    setPhotoUrl('');
    setLinkedProviders({ google: false, apple: false, password: false });
    setIsProfileSettingsOpen(false);
    setMessages([]);
    setSessions([]);
    setHistoryRows([]);
    setView('chat');
    setChatError(null);
  };

  if (!authReady || (firebaseUser && isLoadingWorkspace)) {
    return (
      <main className="min-h-screen bg-[#F5F6F8] text-slate-900 flex items-center justify-center p-6">
        <p className="text-sm text-slate-600">Loading your MyChat workspace…</p>
      </main>
    );
  }

  const resolvedUserEmail =
    firebaseUser?.email ||
    firebaseUser?.providerData.find((p) => p.email)?.email ||
    '';

  if (!firebaseUser || !resolvedUserEmail) {
    return (
      <LoginScreen
        onProviderLogin={handleProviderLogin}
        onEmailAuth={handleEmailAuth}
        onPasswordReset={handlePasswordReset}
        loadingProvider={loadingProvider}
        serverError={loginError}
        serverNotice={loginNotice}
      />
    );
  }

  const userEmail = resolvedUserEmail;
  const activeSession = sessions.find((s) => s.session_id === activeSessionId);
  const activeChatTitle = activeSession?.preview || 'New conversation';

  const startHeaderRename = () => {
    setIsConfirmingHeaderDelete(false);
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

  const confirmHeaderDelete = async () => {
    setIsDeletingHeader(true);
    const ok = await handleDeleteSession(activeSessionId);
    setIsDeletingHeader(false);
    if (ok) {
      setIsConfirmingHeaderDelete(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F6F8] text-slate-900 flex">
      <Sidebar
        email={userEmail}
        displayName={displayName}
        photoUrl={photoUrl}
        onOpenProfileSettings={() => setIsProfileSettingsOpen(true)}
        provider={provider}
        onProviderChange={setProvider}
        language={language}
        onLanguageChange={handleLanguageChange}
        view={view}
        onViewChange={(nextView) => {
          setView(nextView);
          setIsRenamingHeader(false);
          setIsConfirmingHeaderDelete(false);
        }}
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={(id) => void handleSelectSession(id)}
        onRenameSession={handleRenameSession}
        onDeleteSession={handleDeleteSession}
        onNewChat={handleNewChat}
        onLogout={() => void handleLogout()}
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
                ) : isConfirmingHeaderDelete && activeSession ? (
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm font-medium text-slate-800 truncate max-w-[160px] sm:max-w-xs">
                      Delete &ldquo;{activeChatTitle}&rdquo;?
                    </span>
                    <button
                      type="button"
                      disabled={isDeletingHeader}
                      onClick={() => void confirmHeaderDelete()}
                      className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-md transition-colors shrink-0"
                    >
                      {isDeletingHeader ? 'Deleting...' : 'Delete'}
                    </button>
                    <button
                      type="button"
                      disabled={isDeletingHeader}
                      onClick={() => setIsConfirmingHeaderDelete(false)}
                      className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-[#F0F2F5] rounded-md shrink-0"
                    >
                      Cancel
                    </button>
                  </div>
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
                    {activeSession && (
                      <button
                        type="button"
                        onClick={() => setIsConfirmingHeaderDelete(true)}
                        aria-label="Delete active chat"
                        title="Delete chat"
                        className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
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

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsProfileSettingsOpen(true)}
              aria-label="Open account settings"
              className="lg:hidden rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
            >
              <UserAvatar photoUrl={photoUrl} displayName={displayName} email={userEmail} size="sm" />
            </button>

            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-[#D5D9E2] rounded-lg hover:bg-[#FAFBFD] transition-colors whitespace-nowrap shrink-0 shadow-[0_1px_2px_rgba(15,23,42,0.03)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>New chat</span>
            </button>
          </div>
        </header>

        {view === 'chat' ? (
          <ChatView
            sessionId={activeSessionId}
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
            onRetry={() => void fetchAllHistory(firebaseUser)}
          />
        )}
      </div>

      <ProfileSettingsModal
        open={isProfileSettingsOpen}
        email={userEmail}
        displayName={displayName}
        photoUrl={photoUrl}
        linkedProviders={linkedProviders}
        onClose={() => setIsProfileSettingsOpen(false)}
        onSaveProfile={handleSaveProfileSettings}
        onLinkOAuth={handleLinkOAuthProvider}
        onLinkEmailPassword={handleLinkEmailPassword}
        onUnlinkProvider={handleUnlinkProvider}
      />
    </div>
  );
}
