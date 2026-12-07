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

export const PROVIDERS: ProviderName[] = ['Gemini', 'Chat GPT'];

export const BASE_PROMPT = `You are a friendly, thoughtful, and thorough assistant. Rules:
- Give complete, well-explained answers with helpful background context, practical examples, key nuances, and step-by-step reasoning rather than overly brief or bare-bones replies.
- Adapt naturally if the user explicitly asks for a short, one-line, or simple summary; otherwise, aim for the rich, informative depth of a helpful expert.
- Organize multi-part answers cleanly using Markdown headings (##, ###), bullet or numbered lists, bold key terms, and code blocks when useful. Avoid Markdown pipe tables.
- Anticipate helpful follow-up needs by mentioning practical tips, trade-offs, common pitfalls, or logical next steps when relevant.
- Match the user's tone, stay conversational, be honest if you are unsure about something, and refuse harmful, unsafe, or inappropriate requests politely.`;

export function buildSystemPrompt(language: string): string {
  const safeLanguage = language in LANGUAGES ? language : 'English';
  return `${BASE_PROMPT}\n- IMPORTANT: Write ALL of your responses in ${safeLanguage}. Even if the user writes in another language, reply in ${safeLanguage}.`;
}
