import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { LANGUAGES } from '../shared/constants';
import {
  clampMessageContent,
  makeMessageId,
  nowUtc,
  sanitizeProfilePhotoUrl,
  sortHistoryItemsNewestFirst,
  sortSessionsNewestFirst,
  toFirestoreSafeId,
  truncatePreview,
  validateDisplayName,
  validateProfilePhotoUrl,
} from '../shared/formatters';
import type { ChatMessage, MessageRole, SessionSummary, StoredMessageRow } from '../types';

export interface UserProfileData {
  language: string;
  displayName: string;
  photoUrl: string;
}

export async function ensureUserProfile(user: User): Promise<UserProfileData> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const authDisplayName = (user.displayName || '').trim().slice(0, 120);
  const authPhotoUrl = sanitizeProfilePhotoUrl(user.photoURL);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      const lang = typeof data.language === 'string' && data.language in LANGUAGES
        ? data.language
        : 'English';
      const displayName =
        typeof data.displayName === 'string' && data.displayName.trim()
          ? data.displayName.trim().slice(0, 120)
          : authDisplayName;
      const photoUrl =
        'photoUrl' in data && typeof data.photoUrl === 'string'
          ? sanitizeProfilePhotoUrl(data.photoUrl)
          : authPhotoUrl;
      return { language: lang, displayName, photoUrl };
    }
    const email = (
      user.email ||
      user.providerData.find((p) => p.email)?.email ||
      ''
    )
      .trim()
      .toLowerCase();
    await setDoc(ref, {
      uid: user.uid,
      email,
      displayName: authDisplayName,
      photoUrl: authPhotoUrl,
      language: 'English',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      language: 'English',
      displayName: authDisplayName,
      photoUrl: authPhotoUrl,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserLanguage(uid: string, language: string): Promise<void> {
  const safeLanguage = language in LANGUAGES ? language : 'English';
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      language: safeLanguage,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserProfileSettings(
  uid: string,
  params: { displayName: string; photoUrl: string }
): Promise<{ displayName: string; photoUrl: string }> {
  const nameCheck = validateDisplayName(params.displayName);
  if (!nameCheck.valid) {
    throw new Error(nameCheck.error || 'Please enter a valid display name.');
  }
  const photoCheck = validateProfilePhotoUrl(params.photoUrl);
  if (!photoCheck.valid) {
    throw new Error(photoCheck.error || 'Please choose a valid profile picture.');
  }

  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: nameCheck.normalized,
      photoUrl: photoCheck.normalized,
      updatedAt: serverTimestamp(),
    });
    return {
      displayName: nameCheck.normalized,
      photoUrl: photoCheck.normalized,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadUserSessions(uid: string, maxItems = 25): Promise<SessionSummary[]> {
  const path = `users/${uid}/sessions`;
  try {
    const q = query(
      collection(db, 'users', uid, 'sessions'),
      where('ownerUid', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    const active = snap.docs
      .filter((d) => d.data().isDeleted !== true)
      .map((d) => {
        const data = d.data();
        const customTitle = typeof data.title === 'string' && data.title.trim() ? data.title.trim() : null;
        const preview = customTitle || (typeof data.preview === 'string' ? data.preview : 'New conversation');
        return {
          session_id: String(data.sessionId || d.id),
          started_at: String(data.startedAtIso || ''),
          last_message_at: String(data.lastMessageAtIso || ''),
          message_count: Number(data.messageCount || 0),
          title: customTitle,
          preview,
        };
      });
    return sortSessionsNewestFirst(active).slice(0, maxItems);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadSessionMessages(uid: string, sessionId: string): Promise<ChatMessage[]> {
  const path = `users/${uid}/messages`;
  try {
    let docs;
    try {
      const q = query(
        collection(db, 'users', uid, 'messages'),
        where('ownerUid', '==', uid),
        where('sessionId', '==', sessionId),
        limit(200)
      );
      const snap = await getDocs(q);
      docs = snap.docs;
    } catch (innerErr) {
      const code = (innerErr as { code?: string })?.code || '';
      if (code !== 'failed-precondition') {
        throw innerErr;
      }
      const fallbackSnap = await getDocs(
        query(collection(db, 'users', uid, 'messages'), where('ownerUid', '==', uid), limit(500))
      );
      docs = fallbackSnap.docs.filter((d) => d.data().sessionId === sessionId);
    }

    const list: ChatMessage[] = docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        session_id: String(data.sessionId || sessionId),
        ai_used: String(data.aiUsed || 'Gemini'),
        language: String(data.language || 'English'),
        role: (data.role === 'assistant' ? 'assistant' : 'user') as MessageRole,
        content: String(data.content || ''),
        created_at: String(data.createdAtIso || ''),
        seq: Number(data.seq || 0),
      };
    });
    list.sort((a, b) => {
      const seqDiff = (a.seq ?? 0) - (b.seq ?? 0);
      if (seqDiff !== 0) return seqDiff;
      return a.created_at.localeCompare(b.created_at);
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadAllUserHistory(uid: string, email: string): Promise<StoredMessageRow[]> {
  const sessionsPath = `users/${uid}/sessions`;
  const messagesPath = `users/${uid}/messages`;
  try {
    const [sessionSnap, msgSnap] = await Promise.all([
      getDocs(
        query(collection(db, 'users', uid, 'sessions'), where('ownerUid', '==', uid), limit(250))
      ),
      getDocs(
        query(collection(db, 'users', uid, 'messages'), where('ownerUid', '==', uid), limit(500))
      ),
    ]);

    const titleBySession = new Map<string, string | null>();
    const deletedSessionIds = new Set<string>();
    for (const sDoc of sessionSnap.docs) {
      const data = sDoc.data();
      const sid = String(data.sessionId || sDoc.id);
      if (data.isDeleted === true) {
        deletedSessionIds.add(sid);
        continue;
      }
      const title = typeof data.title === 'string' && data.title.trim() ? data.title.trim() : null;
      titleBySession.set(sid, title);
    }

    const rowsWithSeq = msgSnap.docs
      .filter((mDoc) => !deletedSessionIds.has(String(mDoc.data().sessionId || '')))
      .map((mDoc) => {
        const data = mDoc.data();
        const sid = String(data.sessionId || '');
        return {
          id: mDoc.id,
          user_email: email,
          session_id: sid,
          ai_used: String(data.aiUsed || 'Gemini'),
          language: String(data.language || 'English'),
          role: (data.role === 'assistant' ? 'assistant' : 'user') as MessageRole,
          content: String(data.content || ''),
          created_at: String(data.createdAtIso || ''),
          session_title: titleBySession.get(sid) ?? null,
          seq: Number(data.seq || 0),
        };
      });

    return sortHistoryItemsNewestFirst(rowsWithSeq).map(({ seq: _seq, ...row }) => row);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `${sessionsPath} & ${messagesPath}`);
  }
}

export async function saveSessionMessage(params: {
  uid: string;
  sessionId: string;
  existingSession: SessionSummary | null;
  role: MessageRole;
  aiUsed: string;
  language: string;
  content: string;
  createdAtIso: string;
  seq: number;
}): Promise<{ savedMessage: ChatMessage; updatedSession: SessionSummary }> {
  const { uid, sessionId, existingSession, role, aiUsed, language, content, createdAtIso, seq } =
    params;
  const msgId = makeMessageId(seq, role);
  const clampedContent = clampMessageContent(content);
  const safeAiUsed = aiUsed.slice(0, 64) || 'Gemini';
  const safeLang = language in LANGUAGES ? language : 'English';
  const sessionPath = `users/${uid}/sessions/${sessionId}`;

  const batch = writeBatch(db);
  const sessionRef = doc(db, 'users', uid, 'sessions', sessionId);
  const msgRef = doc(db, 'users', uid, 'messages', msgId);

  let updatedSession: SessionSummary;
  if (existingSession) {
    const nextCount = existingSession.message_count + 1;
    const nextPreview =
      existingSession.title && existingSession.title.trim()
        ? existingSession.title.trim().slice(0, 200)
        : existingSession.message_count === 0 && role === 'user'
          ? truncatePreview(clampedContent)
          : truncatePreview(existingSession.preview);

    batch.update(sessionRef, {
      preview: nextPreview,
      messageCount: nextCount,
      lastMessageAtIso: createdAtIso,
      updatedAt: serverTimestamp(),
    });
    updatedSession = {
      ...existingSession,
      preview: nextPreview,
      message_count: nextCount,
      last_message_at: createdAtIso,
    };
  } else {
    const preview = truncatePreview(clampedContent);
    batch.set(sessionRef, {
      sessionId,
      ownerUid: uid,
      title: '',
      preview,
      messageCount: 1,
      startedAtIso: createdAtIso,
      lastMessageAtIso: createdAtIso,
      isDeleted: false,
      deletedAtIso: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    updatedSession = {
      session_id: sessionId,
      started_at: createdAtIso,
      last_message_at: createdAtIso,
      preview,
      title: null,
      message_count: 1,
    };
  }

  batch.set(msgRef, {
    ownerUid: uid,
    sessionId,
    aiUsed: safeAiUsed,
    language: safeLang,
    role,
    content: clampedContent,
    createdAtIso,
    seq,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, sessionPath);
  }

  return {
    savedMessage: {
      id: msgId,
      session_id: sessionId,
      ai_used: safeAiUsed,
      language: safeLang,
      role,
      content: clampedContent,
      created_at: createdAtIso,
      seq,
    },
    updatedSession,
  };
}

export async function renameUserSession(
  uid: string,
  sessionId: string,
  existingSession: SessionSummary | null,
  normalizedTitle: string
): Promise<SessionSummary> {
  const safeTitle = normalizedTitle.slice(0, 100);
  const path = `users/${uid}/sessions/${sessionId}`;
  const ref = doc(db, 'users', uid, 'sessions', sessionId);
  const nowIso = nowUtc();

  try {
    if (existingSession) {
      await updateDoc(ref, {
        title: safeTitle,
        preview: safeTitle,
        updatedAt: serverTimestamp(),
      });
      return {
        ...existingSession,
        title: safeTitle,
        preview: safeTitle,
      };
    } else {
      await setDoc(ref, {
        sessionId,
        ownerUid: uid,
        title: safeTitle,
        preview: safeTitle,
        messageCount: 0,
        startedAtIso: nowIso,
        lastMessageAtIso: nowIso,
        isDeleted: false,
        deletedAtIso: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        session_id: sessionId,
        started_at: nowIso,
        last_message_at: nowIso,
        title: safeTitle,
        preview: safeTitle,
        message_count: 0,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function softDeleteUserSession(uid: string, sessionId: string): Promise<void> {
  const path = `users/${uid}/sessions/${sessionId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'sessions', sessionId), {
      isDeleted: true,
      deletedAtIso: nowUtc(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

interface LegacyExportResponse {
  language: string | null;
  sessions: Array<{
    session_id: string;
    started_at: string;
    last_message_at: string;
    preview: string;
    title?: string | null;
    message_count: number;
  }>;
  messages: Array<{
    id: number;
    session_id: string;
    ai_used: string;
    language: string;
    role: MessageRole;
    content: string;
    created_at: string;
  }>;
}

export async function migrateLegacySqliteChats(
  uid: string,
  email: string,
  existingSessions: SessionSummary[]
): Promise<{ imported: boolean; language: string | null }> {
  try {
    const res = await fetch(`/api/legacy/export?email=${encodeURIComponent(email)}`);
    if (!res.ok) return { imported: false, language: null };
    const data = (await res.json()) as LegacyExportResponse;
    if (!data.sessions?.length && !data.messages?.length) {
      return { imported: false, language: data.language || null };
    }

    const existingIds = new Set(existingSessions.map((s) => s.session_id));
    const sessionMap = new Map<string, LegacyExportResponse['sessions'][number]>();
    for (const s of data.sessions || []) {
      const safeSid = toFirestoreSafeId(s.session_id, 'legacy');
      if (!existingIds.has(safeSid)) {
        sessionMap.set(s.session_id, { ...s, session_id: safeSid });
      }
    }

    if (sessionMap.size === 0) {
      return { imported: false, language: data.language || null };
    }

    // Batch import up to 400 writes per batch so Firestore limits are respected
    let batch = writeBatch(db);
    let opCount = 0;

    const commitAndReset = async () => {
      if (opCount > 0) {
        await batch.commit();
        batch = writeBatch(db);
        opCount = 0;
      }
    };

    for (const [, session] of sessionMap) {
      const sessionRef = doc(db, 'users', uid, 'sessions', session.session_id);
      const safeTitle = session.title ? session.title.trim().slice(0, 100) : '';
      const safePreview = safeTitle || truncatePreview(session.preview);
      batch.set(sessionRef, {
        sessionId: session.session_id,
        ownerUid: uid,
        title: safeTitle,
        preview: safePreview,
        messageCount: Math.max(0, Number(session.message_count || 0)),
        startedAtIso: session.started_at || nowUtc(),
        lastMessageAtIso: session.last_message_at || session.started_at || nowUtc(),
        isDeleted: false,
        deletedAtIso: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      opCount += 1;
      if (opCount >= 400) await commitAndReset();
    }

    const orderedMsgs = [...(data.messages || [])].sort((a, b) => a.id - b.id);
    let seqCounter = 1;
    for (const msg of orderedMsgs) {
      const mappedSession = sessionMap.get(msg.session_id);
      if (!mappedSession) continue;
      const safeMsgId = toFirestoreSafeId(`legacy_${msg.id}`, 'msg');
      const msgRef = doc(db, 'users', uid, 'messages', safeMsgId);
      const parsedMs = Date.parse(msg.created_at);
      const seq = Number.isFinite(parsedMs) ? parsedMs * 1000 + seqCounter : Date.now() * 1000 + seqCounter;
      seqCounter += 1;

      batch.set(msgRef, {
        ownerUid: uid,
        sessionId: mappedSession.session_id,
        aiUsed: String(msg.ai_used || 'Gemini').slice(0, 64),
        language: msg.language in LANGUAGES ? msg.language : 'English',
        role: msg.role === 'assistant' ? 'assistant' : 'user',
        content: clampMessageContent(msg.content || ' '),
        createdAtIso: msg.created_at || nowUtc(),
        seq,
        createdAt: serverTimestamp(),
      });
      opCount += 1;
      if (opCount >= 400) await commitAndReset();
    }

    await commitAndReset();
    return { imported: true, language: data.language || null };
  } catch {
    return { imported: false, language: null };
  }
}
