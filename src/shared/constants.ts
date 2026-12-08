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

export const STARTER_PROMPT_POOL: readonly string[] = [
  'Explain how SQLite stores data in a single file.',
  'Draft a short friendly welcome note for a new teammate.',
  'Summarize three practical habits for learning a new language.',
  'Give me a quick 5-minute dinner idea using pantry staples.',
  'Why does the sky turn orange and pink at sunset?',
  'Compare relational databases and document databases in plain English.',
  'Suggest a 3-day itinerary for a first trip to Kyoto.',
  'Write a polite follow-up email after a job interview.',
  'Explain how public-key encryption keeps websites secure.',
  'Give me five low-equipment stretches for people who sit at a desk.',
  'How do noise-canceling headphones cancel out background sound?',
  'Help me outline a 5-minute presentation about renewable energy.',
  'What is the difference between baking soda and baking powder?',
  'Recommend three classic mystery novels and what makes each one great.',
  'Explain how compound interest works with a concrete example.',
  'Create a weekend checklist to declutter and organize a small workspace.',
  'How do airplanes generate lift, and what actually keeps them in the air?',
  'Write a clear bug report template for a software team.',
  'Suggest three healthy high-protein breakfast ideas under 10 minutes.',
  'Explain the difference between HTTP, HTTPS, and WebSockets.',
  'Give me tips for staying focused during deep work without burning out.',
  'What causes ocean tides, and why are there usually two high tides a day?',
  'Help me brainstorm five thoughtful thank-you gift ideas for a mentor.',
  'Explain Git branching and merging using a simple everyday analogy.',
  'Suggest fun indoor trivia topics for a family game night.',
  'How does caffeine keep you awake, and when does it wear off?',
  'Draft a concise agenda for a 30-minute weekly project check-in.',
  'What makes sourdough bread taste different from regular yeast bread?',
  'Explain how GPS calculates your exact location from satellites.',
  'Give me a beginner-friendly 4-week plan to start jogging safely.',
  'Compare solar, wind, and battery storage in simple terms.',
  'Help me write a warm birthday message for a close friend.',
];

export function pickRandomStarterPrompts(
  count = 4,
  pool: readonly string[] = STARTER_PROMPT_POOL,
  rng: () => number = Math.random
): string[] {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.max(0, Math.min(count, copy.length)));
}

