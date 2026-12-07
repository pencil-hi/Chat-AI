import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import type { MessageRole, SessionSummary, StoredMessageRow } from '../src/types';
import { nowUtc } from '../src/shared/formatters.ts';

export class ChatDatabase {
  private db: DatabaseSync;

  constructor(dbPath: string = path.resolve(process.cwd(), 'app.db')) {
    this.db = new DatabaseSync(dbPath);
    this.init();
  }

  private init(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        email TEXT PRIMARY KEY,
        language TEXT DEFAULT 'English'
      );
      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_email TEXT,
        session_id TEXT,
        ai_used TEXT,
        language TEXT,
        role TEXT,
        content TEXT,
        created_at TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_messages_user_session
        ON messages (user_email, session_id, id);
      CREATE TABLE IF NOT EXISTS chat_sessions (
        user_email TEXT NOT NULL,
        session_id TEXT NOT NULL,
        title TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (user_email, session_id)
      );
    `);
  }

  getOrCreateUser(email: string): string {
    const normalized = email.trim().toLowerCase();
    const row = this.db
      .prepare('SELECT language FROM users WHERE email = ?')
      .get(normalized) as { language: string } | undefined;

    if (!row) {
      this.db
        .prepare("INSERT INTO users (email, language) VALUES (?, 'English')")
        .run(normalized);
      return 'English';
    }
    return row.language || 'English';
  }

  saveLanguage(email: string, language: string): void {
    const normalized = email.trim().toLowerCase();
    this.getOrCreateUser(normalized);
    this.db
      .prepare('UPDATE users SET language = ? WHERE email = ?')
      .run(language, normalized);
  }

  saveMessage(
    email: string,
    sessionId: string,
    aiUsed: string,
    language: string,
    role: MessageRole,
    content: string,
    createdAt: string = nowUtc()
  ): StoredMessageRow {
    const normalized = email.trim().toLowerCase();
    const result = this.db
      .prepare(
        `INSERT INTO messages (user_email, session_id, ai_used, language, role, content, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(normalized, sessionId, aiUsed, language, role, content, createdAt);

    return {
      id: Number(result.lastInsertRowid),
      user_email: normalized,
      session_id: sessionId,
      ai_used: aiUsed,
      language,
      role,
      content,
      created_at: createdAt,
    };
  }

  loadHistory(email: string, sessionId: string): StoredMessageRow[] {
    const normalized = email.trim().toLowerCase();
    const rows = this.db
      .prepare(
        `SELECT id, user_email, session_id, ai_used, language, role, content, created_at
         FROM messages
         WHERE user_email = ? AND session_id = ?
         ORDER BY id ASC`
      )
      .all(normalized, sessionId);
    return rows as unknown as StoredMessageRow[];
  }

  renameSession(email: string, sessionId: string, title: string): string {
    const normalized = email.trim().toLowerCase();
    const cleaned = title.trim().replace(/\s+/g, ' ');
    const updatedAt = nowUtc();
    this.getOrCreateUser(normalized);
    this.db
      .prepare(
        `INSERT INTO chat_sessions (user_email, session_id, title, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(user_email, session_id) DO UPDATE SET
           title = excluded.title,
           updated_at = excluded.updated_at`
      )
      .run(normalized, sessionId, cleaned, updatedAt);
    return cleaned;
  }

  loadAllMessages(email: string): StoredMessageRow[] {
    const normalized = email.trim().toLowerCase();
    const rows = this.db
      .prepare(
        `SELECT
           m.id,
           m.user_email,
           m.session_id,
           m.ai_used,
           m.language,
           m.role,
           m.content,
           m.created_at,
           cs.title AS session_title
         FROM messages m
         LEFT JOIN chat_sessions cs
           ON cs.user_email = m.user_email AND cs.session_id = m.session_id
         WHERE m.user_email = ?
         ORDER BY m.id DESC`
      )
      .all(normalized);
    return rows as unknown as StoredMessageRow[];
  }

  listSessions(email: string): SessionSummary[] {
    const normalized = email.trim().toLowerCase();
    const rows = this.db
      .prepare(
        `WITH msg_sessions AS (
           SELECT
             session_id,
             MIN(created_at) AS started_at,
             MAX(created_at) AS last_message_at,
             COUNT(*) AS message_count,
             (
               SELECT content
               FROM messages m2
               WHERE m2.user_email = m1.user_email
                 AND m2.session_id = m1.session_id
                 AND m2.role = 'user'
               ORDER BY m2.id ASC
               LIMIT 1
             ) AS first_user_message
           FROM messages m1
           WHERE user_email = ?
           GROUP BY session_id
         ),
         all_sessions AS (
           SELECT
             COALESCE(m.session_id, cs.session_id) AS session_id,
             COALESCE(m.started_at, cs.updated_at) AS started_at,
             COALESCE(m.last_message_at, cs.updated_at) AS last_message_at,
             COALESCE(m.message_count, 0) AS message_count,
             m.first_user_message AS first_user_message,
             cs.title AS custom_title
           FROM msg_sessions m
           LEFT JOIN chat_sessions cs
             ON cs.user_email = ? AND cs.session_id = m.session_id
           UNION ALL
           SELECT
             cs.session_id AS session_id,
             cs.updated_at AS started_at,
             cs.updated_at AS last_message_at,
             0 AS message_count,
             NULL AS first_user_message,
             cs.title AS custom_title
           FROM chat_sessions cs
           WHERE cs.user_email = ?
             AND NOT EXISTS (
               SELECT 1 FROM msg_sessions m WHERE m.session_id = cs.session_id
             )
         )
         SELECT
           session_id,
           started_at,
           last_message_at,
           message_count,
           first_user_message,
           custom_title
         FROM all_sessions
         ORDER BY last_message_at DESC
         LIMIT 25`
      )
      .all(normalized, normalized, normalized) as Array<{
      session_id: string;
      started_at: string;
      last_message_at: string;
      message_count: number;
      first_user_message: string | null;
      custom_title: string | null;
    }>;

    return rows.map((r) => ({
      session_id: r.session_id,
      started_at: r.started_at,
      last_message_at: r.last_message_at,
      message_count: Number(r.message_count),
      title: r.custom_title,
      preview: r.custom_title || r.first_user_message || 'New conversation',
    }));
  }

  close(): void {
    this.db.close();
  }
}
