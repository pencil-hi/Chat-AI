import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSystemPrompt,
  LANGUAGES,
  LANGUAGE_KEYS,
  pickRandomStarterPrompts,
  PROVIDERS,
  STARTER_PROMPT_POOL,
} from './constants';
import {
  computeHistoryStats,
  displayTime,
  extractDay,
  extractTimeUtc,
  filterHistoryRecords,
  formatHistoryRecords,
  generateHistoryCsv,
  getUniqueDaysDescending,
  makeMessageId,
  makeSessionId,
  toFirestoreSafeId,
  truncatePreview,
  clampMessageContent,
  validateChatTitle,
  validateEmail,
  validateDisplayName,
  validateProfilePhotoUrl,
  sanitizeProfilePhotoUrl,
  getUserInitials,
  getLinkedProviders,
  sortSessionsNewestFirst,
  sortHistoryItemsNewestFirst,
} from './formatters';
import type { StoredMessageRow } from '../types';

test('PROVIDERS lists only Gemini and Chat GPT without parentheses', () => {
  assert.deepEqual(PROVIDERS, ['Gemini', 'Chat GPT']);
});

test('LANGUAGES includes all 20 world languages', () => {
  assert.equal(LANGUAGE_KEYS.length, 20);
  assert.equal(LANGUAGES.English, 'English');
  assert.equal(LANGUAGES.Japanese, '日本語 (Japanese)');
  assert.equal(LANGUAGES.Polish, 'Polski');
});

test('buildSystemPrompt enforces selected language and encourages thorough answers', () => {
  const spanishPrompt = buildSystemPrompt('Spanish');
  assert.match(spanishPrompt, /Write ALL of your responses in Spanish/);
  assert.match(spanishPrompt, /reply in Spanish/);
  assert.match(spanishPrompt, /practical examples/);
  assert.doesNotMatch(spanishPrompt, /Keep answers reasonably concise/);

  const fallbackPrompt = buildSystemPrompt('Klingon');
  assert.match(fallbackPrompt, /Write ALL of your responses in English/);
});

test('UTC timestamp helpers format day, time, and display strings cleanly', () => {
  const iso = '2026-12-07T19:39:12.123Z';
  assert.equal(displayTime(iso), '2026-12-07 19:39');
  assert.equal(extractDay(iso), '2026-12-07');
  assert.equal(extractTimeUtc(iso), '19:39:12');
});

test('validateEmail trims, lowercases, and rejects invalid addresses', () => {
  assert.deepEqual(validateEmail('  Alice@Example.com  '), {
    valid: true,
    normalized: 'alice@example.com',
  });
  assert.equal(validateEmail('').valid, false);
  assert.equal(validateEmail('notanemail').valid, false);
  assert.equal(validateEmail('alice@localhost').valid, false);
});

const SAMPLE_ROWS: StoredMessageRow[] = [
  {
    id: 3,
    user_email: 'alice@example.com',
    session_id: '2026-12-08T09:00:00.000Z',
    ai_used: 'Gemini (fallback)',
    language: 'Spanish',
    role: 'assistant',
    content: '¡Hola! ¿En qué puedo ayudarte hoy?',
    created_at: '2026-12-08T09:00:05.000Z',
  },
  {
    id: 2,
    user_email: 'alice@example.com',
    session_id: '2026-12-08T09:00:00.000Z',
    ai_used: 'ChatGPT (paid)',
    language: 'Spanish',
    role: 'user',
    content: 'Hola, ¿cómo estás?',
    created_at: '2026-12-08T09:00:00.000Z',
  },
  {
    id: 1,
    user_email: 'alice@example.com',
    session_id: '2026-12-07T19:39:12.000Z',
    ai_used: 'Gemini (free)',
    language: 'English',
    role: 'user',
    content: 'What is "SQLite", really?\nExplain briefly.',
    created_at: '2026-12-07T19:39:12.000Z',
  },
];

test('formatHistoryRecords, filterHistoryRecords, and computeHistoryStats behave identically to Python spec', () => {
  const records = formatHistoryRecords(SAMPLE_ROWS);
  assert.equal(records.length, 3);
  assert.equal(records[0].type, 'Answer (Gemini (fallback))');
  assert.equal(records[1].type, 'Question (you)');
  assert.equal(records[0].conversation, '2026-12-08…');

  const stats = computeHistoryStats(records);
  assert.deepEqual(stats, {
    totalMessages: 3,
    questionsAsked: 2,
    daysActive: 2,
    languagesUsed: 2,
  });

  const days = getUniqueDaysDescending(records);
  assert.deepEqual(days, ['2026-12-08', '2026-12-07']);

  const spanishOnly = filterHistoryRecords(records, { language: 'Spanish', day: 'All' });
  assert.equal(spanishOnly.length, 2);

  const dayOnly = filterHistoryRecords(records, { language: 'All', day: '2026-12-07' });
  assert.equal(dayOnly.length, 1);

  const searchFiltered = filterHistoryRecords(records, {
    language: 'All',
    day: 'All',
    searchQuery: 'sqlite',
  });
  assert.equal(searchFiltered.length, 1);
});

test('generateHistoryCsv escapes commas, quotes, and newlines properly', () => {
  const records = formatHistoryRecords(SAMPLE_ROWS);
  const csv = generateHistoryCsv(records);
  const lines = csv.split('\r\n');
  assert.equal(lines[0], 'Day,Time (UTC),Type,Language,Message,Conversation');
  assert.ok(csv.includes('"Hola, ¿cómo estás?"'));
  assert.ok(csv.includes('"What is ""SQLite"", really?\nExplain briefly."'));
});

test('validateChatTitle normalizes whitespace and rejects empty or overly long names', () => {
  assert.deepEqual(validateChatTitle('   Spanish   Practice  '), {
    valid: true,
    normalized: 'Spanish Practice',
  });
  assert.equal(validateChatTitle('   ').valid, false);
  assert.equal(validateChatTitle('a'.repeat(101)).valid, false);
});

test('formatHistoryRecords uses session_title when provided', () => {
  const renamedRows: StoredMessageRow[] = [
    { ...SAMPLE_ROWS[0], session_title: 'Spanish Study' },
  ];
  const records = formatHistoryRecords(renamedRows);
  assert.equal(records[0].conversation, 'Spanish Study');
});

test('Firestore ID and content helpers enforce schema boundaries', () => {
  const sid = makeSessionId();
  const mid = makeMessageId(100, 'user');
  assert.match(sid, /^[a-zA-Z0-9_\-]+$/);
  assert.match(mid, /^[a-zA-Z0-9_\-]+$/);
  assert.match(toFirestoreSafeId('2026-12-07T19:39:12.123456+00:00', 'legacy'), /^[a-zA-Z0-9_\-]+$/);
  assert.equal(truncatePreview('   '), 'New conversation');
  assert.ok(truncatePreview('x'.repeat(250), 180).length <= 180);
  assert.equal(clampMessageContent('a'.repeat(70000)).length, 65536);
});

test('validateDisplayName normalizes spacing and enforces bounds', () => {
  assert.deepEqual(validateDisplayName('  Ada   Lovelace '), {
    valid: true,
    normalized: 'Ada Lovelace',
  });
  assert.equal(validateDisplayName('   ').valid, false);
  assert.equal(validateDisplayName('A'.repeat(121)).valid, false);
});

test('validateProfilePhotoUrl allows empty, https, and compact image data URLs while rejecting unsafe schemes', () => {
  assert.deepEqual(validateProfilePhotoUrl('   '), { valid: true, normalized: '' });
  assert.equal(validateProfilePhotoUrl('https://example.com/avatar.png').valid, true);
  assert.equal(validateProfilePhotoUrl('data:image/jpeg;base64,abc123+/=').valid, true);
  assert.equal(validateProfilePhotoUrl('http://example.com/avatar.png').valid, false);
  assert.equal(validateProfilePhotoUrl('javascript:alert(1)').valid, false);
  assert.equal(validateProfilePhotoUrl('data:image/svg+xml;base64,PHN2Zz4=').valid, false);
  assert.equal(validateProfilePhotoUrl('data:image/jpeg;base64,' + 'A'.repeat(33000)).valid, false);
  assert.equal(sanitizeProfilePhotoUrl('javascript:alert(1)'), '');
});

test('getUserInitials and getLinkedProviders compute consistent profile metadata', () => {
  assert.equal(getUserInitials('Ada Lovelace', 'ada@example.com'), 'AL');
  assert.equal(getUserInitials('Ada', 'ada@example.com'), 'AD');
  assert.equal(getUserInitials('', 'ada@example.com'), 'A');
  assert.deepEqual(
    getLinkedProviders([{ providerId: 'google.com' }, { providerId: 'apple.com' }]),
    { google: true, apple: true, password: false }
  );
  assert.deepEqual(getLinkedProviders([{ providerId: 'password' }]), {
    google: false,
    apple: false,
    password: true,
  });
});

test('pickRandomStarterPrompts selects 4 distinct items and responds to RNG variations', () => {
  assert.ok(STARTER_PROMPT_POOL.length >= 20);
  const first = pickRandomStarterPrompts(4, STARTER_PROMPT_POOL, () => 0.12);
  const second = pickRandomStarterPrompts(4, STARTER_PROMPT_POOL, () => 0.87);
  assert.equal(first.length, 4);
  assert.equal(second.length, 4);
  assert.equal(new Set(first).size, 4);
  assert.equal(new Set(second).size, 4);
  assert.notDeepEqual(first, second);
  for (const item of first) {
    assert.ok(STARTER_PROMPT_POOL.includes(item));
  }
});

test('sortSessionsNewestFirst and sortHistoryItemsNewestFirst sort newest records first', () => {
  const sortedSessions = sortSessionsNewestFirst([
    { id: 'older', last_message_at: '2026-12-08T10:00:00.000Z' },
    { id: 'newer', last_message_at: '2026-12-08T12:00:00.000Z' },
  ]);
  assert.deepEqual(
    sortedSessions.map((s) => s.id),
    ['newer', 'older']
  );

  const sortedHistory = sortHistoryItemsNewestFirst([
    { id: 'm1', seq: 10, created_at: '2026-12-08T10:00:00.000Z' },
    { id: 'm3', seq: 30, created_at: '2026-12-08T10:02:00.000Z' },
    { id: 'm2', seq: 20, created_at: '2026-12-08T10:01:00.000Z' },
  ]);
  assert.deepEqual(
    sortedHistory.map((m) => m.id),
    ['m3', 'm2', 'm1']
  );
});



