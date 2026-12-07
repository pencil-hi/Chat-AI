import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { ChatDatabase } from './server/db.ts';
import { callModel, generatePicture, type HistoryTurn } from './server/ai.ts';
import { buildSystemPrompt, LANGUAGES, PROVIDERS } from './src/shared/constants.ts';
import { clampMessageContent, validateEmail } from './src/shared/formatters.ts';
import type { ProviderName } from './src/types';

const app = express();
const dbPath = process.env.DB_PATH || path.resolve(process.cwd(), 'app.db');
const imagesDir = path.resolve(process.cwd(), 'generated-images');

app.use(express.json({ limit: '1mb' }));

app.get('/api/config', (_req, res) => {
  res.json({
    openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
  });
});

app.post('/api/chat/complete', async (req, res) => {
  const providerRaw = typeof req.body?.provider === 'string' ? req.body.provider : 'Gemini';
  const languageRaw = typeof req.body?.language === 'string' ? req.body.language : 'English';
  const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];

  const history: HistoryTurn[] = [];
  for (const item of rawHistory.slice(-100)) {
    if (!item || typeof item !== 'object') continue;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if ((role === 'user' || role === 'assistant') && typeof content === 'string' && content.trim()) {
      history.push({ role, content: clampMessageContent(content.trim()) });
    }
  }

  if (history.length === 0) {
    res.status(400).json({ error: 'Conversation history cannot be empty.' });
    return;
  }

  const normalizedProvider = providerRaw === 'ChatGPT (paid)' ? 'Chat GPT' : providerRaw;
  const provider: ProviderName = (PROVIDERS as string[]).includes(normalizedProvider)
    ? (normalizedProvider as ProviderName)
    : 'Gemini';
  const language = languageRaw in LANGUAGES ? languageRaw : 'English';

  try {
    const systemPrompt = buildSystemPrompt(language);
    const { reply, aiUsed } = await callModel(provider, history, systemPrompt);
    res.json({ reply, aiUsed });
  } catch (err) {
    const errorMessage =
      err instanceof Error ? err.message : 'Unable to reach AI provider right now.';
    res.status(502).json({ error: errorMessage });
  }
});

app.post('/api/chat/image', async (req, res) => {
  const providerRaw = typeof req.body?.provider === 'string' ? req.body.provider : 'Gemini';
  const promptRaw = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';

  if (!promptRaw) {
    res.status(400).json({ error: 'Type what picture you want to make first.' });
    return;
  }

  const normalizedProvider = providerRaw === 'ChatGPT (paid)' ? 'Chat GPT' : providerRaw;
  const provider: ProviderName = (PROVIDERS as string[]).includes(normalizedProvider)
    ? (normalizedProvider as ProviderName)
    : 'Gemini';

  try {
    const { imageBase64, aiUsed } = await generatePicture(provider, promptRaw.slice(0, 2000));
    fs.mkdirSync(imagesDir, { recursive: true });
    const filename = `img_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.png`;
    const targetPath = path.join(imagesDir, filename);
    fs.writeFileSync(targetPath, Buffer.from(imageBase64, 'base64'));
    res.json({
      imageUrl: `/api/images/${filename}`,
      aiUsed,
    });
  } catch (err) {
    const errorMessage =
      err instanceof Error ? err.message : 'Unable to generate picture right now.';
    res.status(400).json({ error: errorMessage });
  }
});

app.get('/api/images/:filename', (req, res) => {
  const filename = path.basename(req.params.filename || '');
  if (!/^[a-zA-Z0-9_-]+\.png$/.test(filename)) {
    res.status(400).json({ error: 'Invalid image name.' });
    return;
  }
  const filePath = path.resolve(imagesDir, filename);
  if (!filePath.startsWith(imagesDir + path.sep) || !fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Image not found.' });
    return;
  }
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(filePath);
});

app.get('/api/legacy/export', (req, res) => {
  const emailRaw = typeof req.query.email === 'string' ? req.query.email : '';
  const check = validateEmail(emailRaw);
  if (!check.valid) {
    res.status(400).json({ error: check.error });
    return;
  }

  if (!fs.existsSync(dbPath)) {
    res.json({ language: null, sessions: [], messages: [] });
    return;
  }

  let legacyDb: ChatDatabase | null = null;
  try {
    legacyDb = new ChatDatabase(dbPath);
    const sessions = legacyDb.listSessions(check.normalized);
    const messages = legacyDb.loadAllMessages(check.normalized);
    const language = messages.length > 0 || sessions.length > 0
      ? legacyDb.getOrCreateUser(check.normalized)
      : null;
    res.json({ language, sessions, messages });
  } catch {
    res.json({ language: null, sessions: [], messages: [] });
  } finally {
    legacyDb?.close();
  }
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  const port = Number(process.env.PORT || 3000);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`MyChat server running on http://localhost:${port}`);
  });
}

startServer();
