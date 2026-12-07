import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { ChatDatabase } from './server/db.ts';
import { callModel } from './server/ai.ts';
import { buildSystemPrompt, LANGUAGES, PROVIDERS } from './src/shared/constants.ts';
import { nowUtc, validateChatTitle, validateEmail } from './src/shared/formatters.ts';
import type { ProviderName } from './src/types';

const app = express();
const db = new ChatDatabase(process.env.DB_PATH || path.resolve(process.cwd(), 'app.db'));

app.use(express.json({ limit: '1mb' }));

app.post('/api/auth/login', (req, res) => {
  const emailRaw = typeof req.body?.email === 'string' ? req.body.email : '';
  const check = validateEmail(emailRaw);
  if (!check.valid) {
    res.status(400).json({ error: check.error });
    return;
  }

  const language = db.getOrCreateUser(check.normalized);
  const sessions = db.listSessions(check.normalized);
  res.json({
    email: check.normalized,
    language,
    sessionId: nowUtc(),
    sessions,
    openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
  });
});

app.put('/api/users/language', (req, res) => {
  const emailRaw = typeof req.body?.email === 'string' ? req.body.email : '';
  const language = typeof req.body?.language === 'string' ? req.body.language : '';
  const check = validateEmail(emailRaw);

  if (!check.valid) {
    res.status(400).json({ error: check.error });
    return;
  }
  if (!(language in LANGUAGES)) {
    res.status(400).json({ error: 'Unsupported language selection.' });
    return;
  }

  db.saveLanguage(check.normalized, language);
  res.json({ ok: true, language });
});

app.get('/api/chat/sessions', (req, res) => {
  const emailRaw = typeof req.query.email === 'string' ? req.query.email : '';
  const check = validateEmail(emailRaw);
  if (!check.valid) {
    res.status(400).json({ error: check.error });
    return;
  }

  const sessions = db.listSessions(check.normalized);
  res.json({ sessions });
});

app.put('/api/chat/session/rename', (req, res) => {
  const emailRaw = typeof req.body?.email === 'string' ? req.body.email : '';
  const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId : '';
  const titleRaw = typeof req.body?.title === 'string' ? req.body.title : '';

  const emailCheck = validateEmail(emailRaw);
  if (!emailCheck.valid) {
    res.status(400).json({ error: emailCheck.error });
    return;
  }
  if (!sessionId) {
    res.status(400).json({ error: 'Session ID is required.' });
    return;
  }

  const titleCheck = validateChatTitle(titleRaw);
  if (!titleCheck.valid) {
    res.status(400).json({ error: titleCheck.error });
    return;
  }

  const savedTitle = db.renameSession(emailCheck.normalized, sessionId, titleCheck.normalized);
  const sessions = db.listSessions(emailCheck.normalized);
  res.json({ ok: true, title: savedTitle, sessions });
});

app.get('/api/chat/history', (req, res) => {
  const emailRaw = typeof req.query.email === 'string' ? req.query.email : '';
  const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId : '';
  const check = validateEmail(emailRaw);
  if (!check.valid || !sessionId) {
    res.status(400).json({ error: 'Valid email and sessionId are required.' });
    return;
  }

  const messages = db.loadHistory(check.normalized, sessionId);
  res.json({ messages });
});

app.post('/api/chat/send', async (req, res) => {
  const emailRaw = typeof req.body?.email === 'string' ? req.body.email : '';
  const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId : '';
  const providerRaw = typeof req.body?.provider === 'string' ? req.body.provider : 'Gemini (free)';
  const languageRaw = typeof req.body?.language === 'string' ? req.body.language : 'English';
  const contentRaw = typeof req.body?.content === 'string' ? req.body.content : '';
  const skipUserSave = Boolean(req.body?.retryLastUserMessage);

  const check = validateEmail(emailRaw);
  if (!check.valid) {
    res.status(400).json({ error: check.error });
    return;
  }
  const content = contentRaw.trim();
  if (!content && !skipUserSave) {
    res.status(400).json({ error: 'Message content cannot be empty.' });
    return;
  }
  if (!sessionId) {
    res.status(400).json({ error: 'Session ID is required.' });
    return;
  }

  const provider: ProviderName = (PROVIDERS as string[]).includes(providerRaw)
    ? (providerRaw as ProviderName)
    : 'Gemini (free)';
  const language = languageRaw in LANGUAGES ? languageRaw : 'English';

  db.getOrCreateUser(check.normalized);
  const existingHistory = db.loadHistory(check.normalized, sessionId);

  let userMessage = existingHistory[existingHistory.length - 1];
  let historyForModel = existingHistory.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  if (skipUserSave) {
    if (!userMessage || userMessage.role !== 'user') {
      res.status(400).json({ error: 'No pending user message found to retry.' });
      return;
    }
  } else {
    userMessage = db.saveMessage(
      check.normalized,
      sessionId,
      provider,
      language,
      'user',
      content
    );
    historyForModel = [...historyForModel, { role: 'user', content }];
  }

  try {
    const systemPrompt = buildSystemPrompt(language);
    const { reply, aiUsed } = await callModel(provider, historyForModel, systemPrompt);
    const assistantMessage = db.saveMessage(
      check.normalized,
      sessionId,
      aiUsed,
      language,
      'assistant',
      reply
    );
    const sessions = db.listSessions(check.normalized);
    res.json({
      userMessage,
      assistantMessage,
      aiUsed,
      sessions,
    });
  } catch (err) {
    const errorMessage =
      err instanceof Error ? err.message : 'Unable to reach AI provider right now.';
    res.status(502).json({
      error: errorMessage,
      userMessage,
      sessions: db.listSessions(check.normalized),
    });
  }
});

app.get('/api/history', (req, res) => {
  const emailRaw = typeof req.query.email === 'string' ? req.query.email : '';
  const check = validateEmail(emailRaw);
  if (!check.valid) {
    res.status(400).json({ error: check.error });
    return;
  }

  const messages = db.loadAllMessages(check.normalized);
  res.json({ messages });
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
