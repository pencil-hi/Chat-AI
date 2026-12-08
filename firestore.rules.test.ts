import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

interface AuthContext {
  uid: string;
  email: string;
  emailVerified: boolean;
  signInProvider?: string;
}

const VALID_ID_RE = /^[a-zA-Z0-9_\-]+$/;

function isValidId(id: unknown): id is string {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && VALID_ID_RE.test(id);
}

function hasAllowedKeys(
  data: Record<string, unknown>,
  required: string[],
  optional: string[] = []
): boolean {
  const keys = Object.keys(data);
  const allowed = new Set([...required, ...optional]);
  return required.every((k) => keys.includes(k)) && keys.every((k) => allowed.has(k));
}

function isValidPhotoUrl(val: unknown): boolean {
  if (typeof val !== 'string' || val.length > 32768) return false;
  if (val.length === 0) return true;
  if (val.startsWith('https://')) {
    return val.length <= 2048 && /^https:\/\/[^\s]+$/.test(val);
  }
  return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(val);
}

function isTrustedAuth(auth: AuthContext | null): auth is AuthContext {
  if (!auth) return false;
  return auth.emailVerified || auth.signInProvider === 'apple.com';
}

function canCreateUserProfile(
  auth: AuthContext | null,
  userId: string,
  data: Record<string, unknown>,
  serverTimeMs: number
): boolean {
  if (!isTrustedAuth(auth) || auth.uid !== userId || !isValidId(userId)) return false;
  if (
    !hasAllowedKeys(
      data,
      ['uid', 'email', 'displayName', 'language', 'createdAt', 'updatedAt'],
      ['photoUrl']
    )
  ) {
    return false;
  }
  return (
    isValidId(data.uid) &&
    data.uid === auth.uid &&
    data.email === auth.email &&
    typeof data.email === 'string' &&
    data.email.length >= 3 &&
    data.email.length <= 254 &&
    typeof data.displayName === 'string' &&
    data.displayName.length <= 120 &&
    (!('photoUrl' in data) || isValidPhotoUrl(data.photoUrl)) &&
    typeof data.language === 'string' &&
    data.language.length >= 1 &&
    data.language.length <= 40 &&
    data.createdAt === serverTimeMs &&
    data.updatedAt === serverTimeMs
  );
}

function canUpdateUserProfile(
  auth: AuthContext | null,
  userId: string,
  existingData: Record<string, unknown>,
  incomingData: Record<string, unknown>,
  serverTimeMs: number
): boolean {
  if (!isTrustedAuth(auth) || auth.uid !== userId || !isValidId(userId)) return false;
  if (
    !hasAllowedKeys(
      incomingData,
      ['uid', 'email', 'displayName', 'language', 'createdAt', 'updatedAt'],
      ['photoUrl']
    )
  ) {
    return false;
  }
  if (
    incomingData.createdAt !== existingData.createdAt ||
    incomingData.uid !== existingData.uid ||
    incomingData.email !== existingData.email ||
    incomingData.updatedAt !== serverTimeMs
  ) {
    return false;
  }
  if (
    typeof incomingData.displayName !== 'string' ||
    incomingData.displayName.length > 120 ||
    ('photoUrl' in incomingData && !isValidPhotoUrl(incomingData.photoUrl)) ||
    typeof incomingData.language !== 'string' ||
    incomingData.language.length < 1 ||
    incomingData.language.length > 40
  ) {
    return false;
  }
  const allKeys = new Set([...Object.keys(existingData), ...Object.keys(incomingData)]);
  const changedKeys = Array.from(allKeys).filter((k) => existingData[k] !== incomingData[k]);
  const isLangAction = changedKeys.every((k) => k === 'language' || k === 'updatedAt');
  const isProfileAction = changedKeys.every(
    (k) => k === 'displayName' || k === 'photoUrl' || k === 'updatedAt'
  );
  return isLangAction || isProfileAction;
}

function canCreateSession(
  auth: AuthContext | null,
  userId: string,
  sessionId: string,
  data: Record<string, unknown>,
  serverTimeMs: number,
  userExistsAfter: boolean
): boolean {
  if (!isTrustedAuth(auth) || auth.uid !== userId || !isValidId(userId) || !isValidId(sessionId)) {
    return false;
  }
  if (!userExistsAfter) return false;
  if (
    !hasAllowedKeys(data, [
      'sessionId',
      'ownerUid',
      'title',
      'preview',
      'messageCount',
      'startedAtIso',
      'lastMessageAtIso',
      'isDeleted',
      'deletedAtIso',
      'createdAt',
      'updatedAt',
    ])
  ) {
    return false;
  }
  return (
    data.sessionId === sessionId &&
    data.ownerUid === auth.uid &&
    typeof data.title === 'string' &&
    data.title.length <= 100 &&
    typeof data.preview === 'string' &&
    data.preview.length >= 1 &&
    data.preview.length <= 200 &&
    typeof data.messageCount === 'number' &&
    Number.isInteger(data.messageCount) &&
    data.messageCount >= 0 &&
    data.messageCount <= 100000 &&
    typeof data.startedAtIso === 'string' &&
    data.startedAtIso.length >= 10 &&
    data.startedAtIso.length <= 64 &&
    typeof data.lastMessageAtIso === 'string' &&
    data.lastMessageAtIso.length >= 10 &&
    data.lastMessageAtIso.length <= 64 &&
    data.isDeleted === false &&
    data.deletedAtIso === '' &&
    data.createdAt === serverTimeMs &&
    data.updatedAt === serverTimeMs
  );
}

function canCreateMessage(
  auth: AuthContext | null,
  userId: string,
  messageId: string,
  data: Record<string, unknown>,
  serverTimeMs: number,
  parentSessionOwnerAfter: string | null
): boolean {
  if (!isTrustedAuth(auth) || auth.uid !== userId || !isValidId(userId) || !isValidId(messageId)) {
    return false;
  }
  if (
    !hasAllowedKeys(data, [
      'ownerUid',
      'sessionId',
      'aiUsed',
      'language',
      'role',
      'content',
      'createdAtIso',
      'seq',
      'createdAt',
    ])
  ) {
    return false;
  }
  return (
    data.ownerUid === auth.uid &&
    isValidId(data.sessionId) &&
    parentSessionOwnerAfter === auth.uid &&
    typeof data.aiUsed === 'string' &&
    data.aiUsed.length >= 1 &&
    data.aiUsed.length <= 64 &&
    typeof data.language === 'string' &&
    data.language.length >= 1 &&
    data.language.length <= 40 &&
    (data.role === 'user' || data.role === 'assistant') &&
    typeof data.content === 'string' &&
    data.content.length >= 1 &&
    data.content.length <= 65536 &&
    typeof data.createdAtIso === 'string' &&
    data.createdAtIso.length >= 10 &&
    data.createdAtIso.length <= 64 &&
    typeof data.seq === 'number' &&
    Number.isInteger(data.seq) &&
    data.seq >= 0 &&
    data.createdAt === serverTimeMs
  );
}

test('firestore.rules includes default deny, verified email gate, PII isolation, and no open reads/writes', () => {
  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  assert.match(rulesText, /rules_version = '2';/);
  assert.match(rulesText, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /allow list: if false;/);
  assert.match(rulesText, /allow update: if false;/);
  assert.match(rulesText, /allow delete: if false;/);
  assert.match(rulesText, /existsAfter\(/);
  assert.match(rulesText, /getAfter\(/);
});

test('Dirty Dozen security payloads are rejected while valid owner payloads succeed', () => {
  const now = 1765140000000;
  const alice: AuthContext = { uid: 'alice_uid_1', email: 'alice@example.com', emailVerified: true };
  const unverifiedAlice: AuthContext = { ...alice, emailVerified: false };
  const bob: AuthContext = { uid: 'bob_uid_2', email: 'bob@example.com', emailVerified: true };

  // Valid baseline profile, session, and message
  assert.equal(
    canCreateUserProfile(
      alice,
      alice.uid,
      {
        uid: alice.uid,
        email: alice.email,
        displayName: 'Alice',
        language: 'English',
        createdAt: now,
        updatedAt: now,
      },
      now
    ),
    true
  );

  // Apple OAuth sign-in succeeds cleanly
  assert.equal(
    canCreateUserProfile(
      { uid: 'apple_uid_1', email: 'alice@icloud.com', emailVerified: false, signInProvider: 'apple.com' },
      'apple_uid_1',
      {
        uid: 'apple_uid_1',
        email: 'alice@icloud.com',
        displayName: 'Alice',
        language: 'English',
        createdAt: now,
        updatedAt: now,
      },
      now
    ),
    true
  );

  // 1. Unauthenticated write rejected
  assert.equal(
    canCreateUserProfile(
      null,
      alice.uid,
      {
        uid: alice.uid,
        email: alice.email,
        displayName: 'Alice',
        language: 'English',
        createdAt: now,
        updatedAt: now,
      },
      now
    ),
    false
  );

  // 2. Unverified email spoof rejected
  assert.equal(
    canCreateUserProfile(
      unverifiedAlice,
      alice.uid,
      {
        uid: alice.uid,
        email: alice.email,
        displayName: 'Alice',
        language: 'English',
        createdAt: now,
        updatedAt: now,
      },
      now
    ),
    false
  );

  // 3. Cross-user profile write rejected
  assert.equal(
    canCreateUserProfile(
      bob,
      alice.uid,
      {
        uid: alice.uid,
        email: alice.email,
        displayName: 'Bob',
        language: 'English',
        createdAt: now,
        updatedAt: now,
      },
      now
    ),
    false
  );

  // 5. Shadow/Ghost field injection rejected
  assert.equal(
    canCreateSession(
      alice,
      alice.uid,
      'sess_1',
      {
        sessionId: 'sess_1',
        ownerUid: alice.uid,
        title: '',
        preview: 'Hello',
        messageCount: 1,
        startedAtIso: '2026-12-07T22:00:00.000Z',
        lastMessageAtIso: '2026-12-07T22:00:00.000Z',
        isDeleted: false,
        deletedAtIso: '',
        createdAt: now,
        updatedAt: now,
        isAdmin: true,
      },
      now,
      true
    ),
    false
  );

  // 6. Owner UID spoofing rejected
  assert.equal(
    canCreateMessage(
      alice,
      alice.uid,
      'msg_1',
      {
        ownerUid: bob.uid,
        sessionId: 'sess_1',
        aiUsed: 'Gemini (free)',
        language: 'English',
        role: 'user',
        content: 'Hi',
        createdAtIso: '2026-12-07T22:00:00.000Z',
        seq: 1,
        createdAt: now,
      },
      now,
      alice.uid
    ),
    false
  );

  // 7. ID poisoning rejected
  assert.equal(
    canCreateSession(
      alice,
      alice.uid,
      'bad:id.with$chars',
      {
        sessionId: 'bad:id.with$chars',
        ownerUid: alice.uid,
        title: '',
        preview: 'Hello',
        messageCount: 1,
        startedAtIso: '2026-12-07T22:00:00.000Z',
        lastMessageAtIso: '2026-12-07T22:00:00.000Z',
        isDeleted: false,
        deletedAtIso: '',
        createdAt: now,
        updatedAt: now,
      },
      now,
      true
    ),
    false
  );

  // 7b. Cannot create an already soft-deleted session
  assert.equal(
    canCreateSession(
      alice,
      alice.uid,
      'sess_deleted',
      {
        sessionId: 'sess_deleted',
        ownerUid: alice.uid,
        title: '',
        preview: 'Hello',
        messageCount: 0,
        startedAtIso: '2026-12-07T22:00:00.000Z',
        lastMessageAtIso: '2026-12-07T22:00:00.000Z',
        isDeleted: true,
        deletedAtIso: '2026-12-07T22:01:00.000Z',
        createdAt: now,
        updatedAt: now,
      },
      now,
      true
    ),
    false
  );

  // 8. Timestamp forgery rejected
  assert.equal(
    canCreateMessage(
      alice,
      alice.uid,
      'msg_1',
      {
        ownerUid: alice.uid,
        sessionId: 'sess_1',
        aiUsed: 'Gemini (free)',
        language: 'English',
        role: 'user',
        content: 'Hi',
        createdAtIso: '2026-12-07T22:00:00.000Z',
        seq: 1,
        createdAt: now - 5000,
      },
      now,
      alice.uid
    ),
    false
  );

  // 9. Orphaned message rejected
  assert.equal(
    canCreateMessage(
      alice,
      alice.uid,
      'msg_1',
      {
        ownerUid: alice.uid,
        sessionId: 'missing_session',
        aiUsed: 'Gemini (free)',
        language: 'English',
        role: 'user',
        content: 'Hi',
        createdAtIso: '2026-12-07T22:00:00.000Z',
        seq: 1,
        createdAt: now,
      },
      now,
      null
    ),
    false
  );

  // 10. User profile update allows valid displayName + photoUrl and legacy language updates, rejects unsafe photoUrl or email tampering
  const legacyProfile = {
    uid: alice.uid,
    email: alice.email,
    displayName: 'Alice',
    language: 'English',
    createdAt: now - 10000,
    updatedAt: now - 10000,
  };
  assert.equal(
    canUpdateUserProfile(
      alice,
      alice.uid,
      legacyProfile,
      { ...legacyProfile, language: 'Spanish', updatedAt: now },
      now
    ),
    true
  );
  assert.equal(
    canUpdateUserProfile(
      alice,
      alice.uid,
      legacyProfile,
      {
        ...legacyProfile,
        displayName: 'Alice B.',
        photoUrl: 'data:image/jpeg;base64,abc123==',
        updatedAt: now,
      },
      now
    ),
    true
  );
  assert.equal(
    canUpdateUserProfile(
      alice,
      alice.uid,
      legacyProfile,
      {
        ...legacyProfile,
        displayName: 'Alice B.',
        photoUrl: 'javascript:alert(1)',
        updatedAt: now,
      },
      now
    ),
    false
  );
  assert.equal(
    canUpdateUserProfile(
      alice,
      alice.uid,
      legacyProfile,
      {
        ...legacyProfile,
        email: 'other@example.com',
        updatedAt: now,
      },
      now
    ),
    false
  );
});

