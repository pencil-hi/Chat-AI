export type ProviderName = 'Gemini (free)' | 'ChatGPT (paid)';

export type MessageRole = 'user' | 'assistant';

export type WorkspaceView = 'chat' | 'history';

export interface ChatMessage {
  id?: string | number;
  user_email?: string;
  session_id?: string;
  ai_used: string;
  language: string;
  role: MessageRole;
  content: string;
  created_at: string;
  seq?: number;
}

export interface SessionSummary {
  session_id: string;
  started_at: string;
  last_message_at: string;
  preview: string;
  title?: string | null;
  message_count: number;
}

export interface StoredMessageRow {
  id: string | number;
  user_email: string;
  session_id: string;
  ai_used: string;
  language: string;
  role: MessageRole;
  content: string;
  created_at: string;
  session_title?: string | null;
}

export interface HistoryRecord {
  id: string | number;
  day: string;
  timeUtc: string;
  type: string;
  role: MessageRole;
  aiUsed: string;
  language: string;
  message: string;
  conversation: string;
  sessionId: string;
  createdAt: string;
}

export interface HistoryStats {
  totalMessages: number;
  questionsAsked: number;
  daysActive: number;
  languagesUsed: number;
}
