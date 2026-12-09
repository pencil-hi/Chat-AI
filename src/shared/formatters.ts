import type { HistoryRecord, HistoryStats, StoredMessageRow } from '../types';

export function nowUtc(): string {
  return new Date().toISOString();
}

export function displayTime(isoString: string): string {
  if (!isoString || isoString.length < 16) {
    return isoString || '';
  }
  return isoString.slice(0, 16).replace('T', ' ');
}

export function extractDay(isoString: string): string {
  return isoString ? isoString.slice(0, 10) : '';
}

export function extractTimeUtc(isoString: string): string {
  return isoString && isoString.length >= 19 ? isoString.slice(11, 19) : '';
}

export function validateEmail(rawEmail: string): { valid: boolean; normalized: string; error?: string } {
  const normalized = rawEmail.trim().toLowerCase();
  if (!normalized) {
    return { valid: false, normalized: '', error: 'Please enter your email address.' };
  }
  const atIndex = normalized.indexOf('@');
  if (atIndex <= 0 || atIndex === normalized.length - 1) {
    return { valid: false, normalized, error: 'Please enter a valid email address containing @.' };
  }
  const domain = normalized.slice(atIndex + 1);
  if (!domain.includes('.') || domain.startsWith('.') || domain.endsWith('.')) {
    return { valid: false, normalized, error: 'Please enter a valid email domain (e.g. name@example.com).' };
  }
  return { valid: true, normalized };
}

export function validateChatTitle(rawTitle: string): { valid: boolean; normalized: string; error?: string } {
  const normalized = rawTitle.trim().replace(/\s+/g, ' ');
  if (!normalized) {
    return { valid: false, normalized: '', error: 'Chat name cannot be empty.' };
  }
  if (normalized.length > 100) {
    return {
      valid: false,
      normalized: normalized.slice(0, 100),
      error: 'Chat name must be 100 characters or fewer.',
    };
  }
  return { valid: true, normalized };
}

export function makeSessionId(): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `sess_${ts}_${rand}`;
}

export function makeMessageId(seq: number, role: 'user' | 'assistant'): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `msg_${seq}_${role}_${rand}`;
}

export function toFirestoreSafeId(rawId: string, prefix = 'id'): string {
  const sanitized = String(rawId || '')
    .replace(/[^a-zA-Z0-9_\-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const base = sanitized ? `${prefix}_${sanitized}` : `${prefix}_${Date.now().toString(36)}`;
  return base.slice(0, 120);
}

export function truncatePreview(content: string, maxLen = 180): string {
  const cleaned = String(content || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'New conversation';
  return cleaned.length <= maxLen ? cleaned : `${cleaned.slice(0, maxLen - 1)}…`;
}

export function clampMessageContent(content: string, maxLen = 65536): string {
  const str = String(content || '');
  return str.length <= maxLen ? str : str.slice(0, maxLen);
}

export function formatHistoryRecords(rows: StoredMessageRow[]): HistoryRecord[] {
  return rows.map((row) => ({
    id: row.id,
    day: extractDay(row.created_at),
    timeUtc: extractTimeUtc(row.created_at),
    type: row.role === 'user' ? 'Question (you)' : `Answer (${row.ai_used})`,
    role: row.role,
    aiUsed: row.ai_used,
    language: row.language,
    message: row.content,
    conversation: row.session_title?.trim() || `${row.session_id.slice(0, 10)}…`,
    sessionId: row.session_id,
    createdAt: row.created_at,
  }));
}

export interface HistoryFilters {
  language: string;
  day: string;
  searchQuery?: string;
}

export function filterHistoryRecords(records: HistoryRecord[], filters: HistoryFilters): HistoryRecord[] {
  const query = (filters.searchQuery || '').trim().toLowerCase();
  return records.filter((rec) => {
    if (filters.language !== 'All' && rec.language !== filters.language) {
      return false;
    }
    if (filters.day !== 'All' && rec.day !== filters.day) {
      return false;
    }
    if (query) {
      const haystack = `${rec.message} ${rec.type} ${rec.language}`.toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }
    return true;
  });
}

export function getUniqueDaysDescending(records: HistoryRecord[]): string[] {
  const days = new Set<string>();
  for (const rec of records) {
    if (rec.day) {
      days.add(rec.day);
    }
  }
  return Array.from(days).sort((a, b) => b.localeCompare(a));
}

export function computeHistoryStats(records: HistoryRecord[]): HistoryStats {
  const days = new Set<string>();
  const languages = new Set<string>();
  let questionsAsked = 0;

  for (const rec of records) {
    if (rec.type === 'Question (you)') {
      questionsAsked += 1;
    }
    if (rec.day) {
      days.add(rec.day);
    }
    if (rec.language) {
      languages.add(rec.language);
    }
  }

  return {
    totalMessages: records.length,
    questionsAsked,
    daysActive: days.size,
    languagesUsed: languages.size,
  };
}

function escapeCsvCell(value: string): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateHistoryCsv(records: HistoryRecord[]): string {
  const headers = ['Day', 'Time (UTC)', 'Type', 'Language', 'Message', 'Conversation'];
  const lines = [headers.map(escapeCsvCell).join(',')];

  for (const rec of records) {
    lines.push(
      [
        rec.day,
        rec.timeUtc,
        rec.type,
        rec.language,
        rec.message,
        rec.conversation,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return lines.join('\r\n');
}

export const MAX_DISPLAY_NAME_LENGTH = 120;
export const MAX_PHOTO_URL_LENGTH = 32768;
export const MAX_HTTPS_PHOTO_URL_LENGTH = 2048;
export const SAFE_PHOTO_URL_RE =
  /^(|https:\/\/[^\s]+|data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+)$/;

export function validateDisplayName(rawName: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = String(rawName || '').trim().replace(/\s+/g, ' ');
  if (!normalized) {
    return { valid: false, normalized: '', error: 'Please enter a display name.' };
  }
  if (normalized.length > MAX_DISPLAY_NAME_LENGTH) {
    return {
      valid: false,
      normalized: normalized.slice(0, MAX_DISPLAY_NAME_LENGTH),
      error: `Display name must be ${MAX_DISPLAY_NAME_LENGTH} characters or fewer.`,
    };
  }
  return { valid: true, normalized };
}

export function validateProfilePhotoUrl(rawUrl: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = String(rawUrl || '').trim();
  if (!normalized) {
    return { valid: true, normalized: '' };
  }
  if (normalized.startsWith('https://') && normalized.length > MAX_HTTPS_PHOTO_URL_LENGTH) {
    return {
      valid: false,
      normalized,
      error: `Image URL must be ${MAX_HTTPS_PHOTO_URL_LENGTH} characters or fewer.`,
    };
  }
  if (normalized.length > MAX_PHOTO_URL_LENGTH) {
    return {
      valid: false,
      normalized,
      error: 'Profile image is too large. Please choose a smaller image.',
    };
  }
  if (!SAFE_PHOTO_URL_RE.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Use an https:// image link or upload a PNG, JPEG, or WebP picture.',
    };
  }
  return { valid: true, normalized };
}

export function sanitizeProfilePhotoUrl(rawUrl: string | null | undefined): string {
  const check = validateProfilePhotoUrl(rawUrl || '');
  return check.valid ? check.normalized : '';
}

export function getUserInitials(displayName: string | null | undefined, email: string): string {
  const cleanedName = String(displayName || '').trim().replace(/\s+/g, ' ');
  if (cleanedName) {
    const parts = cleanedName.split(' ').filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return cleanedName.slice(0, 2).toUpperCase();
  }
  const cleanedEmail = String(email || '').trim();
  if (cleanedEmail) {
    return cleanedEmail[0].toUpperCase();
  }
  return 'U';
}

export interface LinkedProviderStatus {
  google: boolean;
  apple: boolean;
  password: boolean;
}

export function getLinkedProviders(
  providerData: ReadonlyArray<{ providerId?: string | null }> | null | undefined
): LinkedProviderStatus {
  const ids = new Set((providerData || []).map((p) => p.providerId).filter(Boolean));
  return {
    google: ids.has('google.com'),
    apple: ids.has('apple.com'),
    password: ids.has('password'),
  };
}

export function sortSessionsNewestFirst<T extends { last_message_at: string }>(sessions: T[]): T[] {
  return [...sessions].sort((a, b) => b.last_message_at.localeCompare(a.last_message_at));
}

export function sortHistoryItemsNewestFirst<T extends { seq?: number; created_at: string }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const seqA = typeof a.seq === 'number' && Number.isFinite(a.seq) ? a.seq : 0;
    const seqB = typeof b.seq === 'number' && Number.isFinite(b.seq) ? b.seq : 0;
    if (seqB !== seqA) return seqB - seqA;
    return b.created_at.localeCompare(a.created_at);
  });
}


