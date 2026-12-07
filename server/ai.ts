import { GoogleGenAI } from '@google/genai';
import type { MessageRole, ProviderName } from '../src/types';

export interface HistoryTurn {
  role: MessageRole;
  content: string;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add it in the Settings > Secrets panel.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function callGemini(
  history: HistoryTurn[],
  systemPrompt: string
): Promise<string> {
  const ai = getGeminiClient();
  const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

  for (const turn of history) {
    const role: 'user' | 'model' = turn.role === 'assistant' ? 'model' : 'user';
    const last = contents[contents.length - 1];
    if (last && last.role === role) {
      last.parts.push({ text: turn.content });
    } else {
      contents.push({ role, parts: [{ text: turn.content }] });
    }
  }

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents,
    config: {
      systemInstruction: systemPrompt,
    },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error('Gemini returned an empty response.');
  }
  return text;
}

export async function callChatGPT(
  history: HistoryTurn[],
  systemPrompt: string
): Promise<string> {
  const openaiKey = process.env.OPENAI_API_KEY;
  if (!openaiKey) {
    throw new Error('No OpenAI key set — using Gemini instead.');
  }

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${openaiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        ...history.map((turn) => ({ role: turn.role, content: turn.content })),
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`OpenAI API error (${response.status}): ${errText}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) {
    throw new Error('ChatGPT returned an empty response.');
  }
  return text;
}

export async function callModel(
  provider: ProviderName,
  history: HistoryTurn[],
  systemPrompt: string
): Promise<{ reply: string; aiUsed: string }> {
  if (provider === 'ChatGPT (paid)') {
    try {
      const reply = await callChatGPT(history, systemPrompt);
      return { reply, aiUsed: 'ChatGPT (paid)' };
    } catch {
      const reply = await callGemini(history, systemPrompt);
      return { reply, aiUsed: 'Gemini (fallback)' };
    }
  }

  const reply = await callGemini(history, systemPrompt);
  return { reply, aiUsed: 'Gemini (free)' };
}
