import type { ProviderName } from '../types';

export const LANGUAGES: Record<string, string> = {
  English: 'English',
  Spanish: 'Español',
  Mandarin: '中文 (Chinese)',
  Hindi: 'हिन्दी (Hindi)',
  Arabic: 'العربية (Arabic)',
  French: 'Français',
  Bengali: 'বাংলা (Bengali)',
  Portuguese: 'Português',
  Russian: 'Русский (Russian)',
  Urdu: 'اردو (Urdu)',
  Indonesian: 'Bahasa Indonesia',
  German: 'Deutsch',
  Japanese: '日本語 (Japanese)',
  Korean: '한국어 (Korean)',
  Vietnamese: 'Tiếng Việt',
  Italian: 'Italiano',
  Turkish: 'Türkçe',
  Swahili: 'Kiswahili',
  Dutch: 'Nederlands',
  Polish: 'Polski',
};

export const LANGUAGE_KEYS = Object.keys(LANGUAGES);

export const PROVIDERS: ProviderName[] = ['Gemini (free)', 'ChatGPT (paid)'];

export const BASE_PROMPT = `You are a friendly, helpful assistant. Rules:
- Answer questions clearly and accurately.
- Match the user's tone and keep replies conversational.
- If you're not sure about something, say so honestly.
- Refuse harmful, unsafe, or inappropriate requests politely.
- Keep answers reasonably concise unless the user asks for detail.`;

export function buildSystemPrompt(language: string): string {
  const safeLanguage = language in LANGUAGES ? language : 'English';
  return `${BASE_PROMPT}\n- IMPORTANT: Write ALL of your responses in ${safeLanguage}. Even if the user writes in another language, reply in ${safeLanguage}.`;
}
