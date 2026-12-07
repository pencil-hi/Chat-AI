import test from 'node:test';
import assert from 'node:assert/strict';
import { ChatDatabase } from './db';

test('ChatDatabase creates users, persists language preference, and logs messages', () => {
  const db = new ChatDatabase(':memory:');

  try {
    assert.equal(db.getOrCreateUser('User@Example.com'), 'English');
    db.saveLanguage('user@example.com', 'Japanese');
    assert.equal(db.getOrCreateUser('user@example.com'), 'Japanese');

    const sessionId = '2026-12-07T19:00:00.000Z';
    const userMsg = db.saveMessage(
      'user@example.com',
      sessionId,
      'Gemini (free)',
      'Japanese',
      'user',
      'こんにちは'
    );
    assert.equal(userMsg.id, 1);

    const aiMsg = db.saveMessage(
      'user@example.com',
      sessionId,
      'Gemini (free)',
      'Japanese',
      'assistant',
      'こんにちは！お手伝いできることはありますか？'
    );
    assert.equal(aiMsg.id, 2);

    const history = db.loadHistory('user@example.com', sessionId);
    assert.equal(history.length, 2);
    assert.equal(history[0].role, 'user');
    assert.equal(history[1].role, 'assistant');

    const all = db.loadAllMessages('user@example.com');
    assert.equal(all.length, 2);
    assert.equal(all[0].id, 2);

    const sessions = db.listSessions('user@example.com');
    assert.equal(sessions.length, 1);
    assert.equal(sessions[0].preview, 'こんにちは');
    assert.equal(sessions[0].message_count, 2);
  } finally {
    db.close();
  }
});
