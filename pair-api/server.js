'use strict';

const path = require('node:path');
const fs = require('node:fs/promises');
const express = require('express');
const cors = require('cors');
const { rateLimit } = require('express-rate-limit');
const pino = require('pino');
const QRCode = require('qrcode');
const {
  normalizePhoneNumber, newSessionId, newImportToken, tokenDigest,
  matchesToken, isSessionId,
} = require('./utils');

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });
const dataDir = path.resolve(process.env.PAIR_DATA_DIR || path.join(__dirname, 'data'));
const sessionsDir = path.join(dataDir, 'sessions');
const reconnectLimit = Number.parseInt(process.env.PAIR_MAX_RECONNECTS || '5', 10);
const records = new Map();
const sockets = new Map();
const starting = new Set();
// Import tokens are deliberately process-memory-only. Their SHA-256 digests are persisted.
const importTokens = new Map();
const app = express();
const origins = (process.env.ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean);

app.disable('x-powered-by');
app.use(cors({
  origin(origin, callback) {
    if (!origin || origins.includes(origin)) return callback(null, true);
    return callback(new Error('Origin is not allowed by CORS'));
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 600,
}));
app.use(express.json({ limit: '8kb', strict: true }));

const pairLimit = rateLimit({
  windowMs: Number.parseInt(process.env.PAIR_RATE_LIMIT_WINDOW_MS || '900000', 10),
  limit: Number.parseInt(process.env.PAIR_RATE_LIMIT_MAX || '5', 10),
  standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Too many pairing requests. Try again later.' },
});
const statusLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number.parseInt(process.env.PAIR_STATUS_RATE_LIMIT_MAX || '60', 10),
  standardHeaders: 'draft-7', legacyHeaders: false,
});

// Explicit allowlist prevents accidental publication of tokens, digests, phone numbers,
// filesystem paths, or future internal fields.
const PUBLIC_FIELDS = ['sessionId', 'status', 'method', 'connected', 'createdAt', 'updatedAt', 'pairingCode', 'qr', 'error', 'reconnectAttempts', 'importMessageSent'];
function publicRecord(record) {
  return Object.fromEntries(PUBLIC_FIELDS.filter(key => record[key] !== undefined).map(key => [key, record[key]]));
}

// Persist an explicit allowlist. Never serialize the live object, which may contain secrets.
const PERSISTED_FIELDS = ['sessionId', 'phoneNumber', 'method', 'status', 'connected', 'createdAt', 'updatedAt', 'importTokenDigest', 'importMessageSent', 'reconnectAttempts', 'pairingCode', 'qr', 'error'];
async function persist(record) {
  record.updatedAt = new Date().toISOString();
  const persisted = Object.fromEntries(PERSISTED_FIELDS.filter(key => record[key] !== undefined).map(key => [key, record[key]]));
  const file = path.join(record.authPath, 'record.json');
  const temp = `${file}.${newSessionId()}.tmp`;
  await fs.writeFile(temp, JSON.stringify(persisted), { mode: 0o600, flag: 'wx' });
  await fs.rename(temp, file);
}

function disconnectSocket(id, reason) {
  const socket = sockets.get(id);
  sockets.delete(id);
  if (socket) {
    try { socket.ws.close(); } catch (error) { logger.warn({ id, err: error }, 'Socket close failed'); }
  }
  if (reason) logger.info({ id, reason }, 'Pairing socket disconnected');
}

async function sendImportDetails(record, socket) {
  if (record.importMessageSent) return;
  const importToken = importTokens.get(record.sessionId);
  // After restart the token is intentionally unavailable in memory. The original token
  // remains valid because its digest is persisted, so never invent or resend a token.
  if (!importToken) return;
  const prefix = process.env.PAIRING_MESSAGE || 'MAKER-BOT linked successfully.';
  const text = `${prefix}\n\nSession ID: ${record.sessionId}\nPAIR_API_TOKEN: ${importToken}\n\nKeep this token private. Configure SESSION with the Session ID, PAIR_API_URL with this API origin, and PAIR_API_TOKEN with the token to import the complete session into MAKER-BOT.`;
  await socket.sendMessage(`${record.phoneNumber}@s.whatsapp.net`, { text });
  record.importMessageSent = true;
  // Persist only the digest and other safe metadata; the raw token stays memory-only.
  await persist(record);
  importTokens.delete(record.sessionId);
}

function setupSocket(record, { pairing = false } = {}) {
  if (starting.has(record.sessionId) || sockets.has(record.sessionId)) return;
  starting.add(record.sessionId);
  void (async () => {
    let socket;
    try {
      const baileys = require('@whiskeysockets/baileys');
      const makeWASocket = baileys.default || baileys;
      const { state, saveCreds } = await baileys.useMultiFileAuthState(record.authPath);
      socket = makeWASocket({
        auth: state,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: false,
        browser: ['MAKER-BOT Pair API', 'Chrome', '1.0.0'],
        syncFullHistory: false,
        connectTimeoutMs: 60_000,
        keepAliveIntervalMs: 30_000,
        retryRequestDelayMs: 5_000,
      });
      sockets.set(record.sessionId, socket);
      record.status = state.creds.registered ? 'reconnecting' : 'pairing';
      record.error = undefined;
      await persist(record);
      socket.ev.on('creds.update', async () => {
        try { await saveCreds(); } catch (error) { logger.error({ id: record.sessionId, err: error }, 'Could not save auth credentials'); }
      });
      socket.ev.on('connection.update', async update => {
        if (update.qr) {
          try {
            record.qr = await QRCode.toDataURL(update.qr);
            record.status = 'pairing';
            await persist(record);
          } catch (error) {
            logger.error({ id: record.sessionId, err: error }, 'QR generation failed');
          }
        }
        if (update.connection === 'open') {
          record.connected = true;
          record.status = 'connected';
          record.error = undefined;
          record.qr = undefined;
          record.reconnectAttempts = 0;
          try {
            const me = socket.user?.id?.split(':')[0]?.split('@')[0];
            if (me) record.phoneNumber = me;
            if (!record.importMessageSent) await sendImportDetails(record, socket);
            await persist(record);
          } catch (error) {
            logger.error({ id: record.sessionId, err: error }, 'Connected, but could not deliver import details');
            record.error = 'Connected, but could not deliver import details. Auth files were retained.';
            await persist(record);
          }
        }
        if (update.connection === 'close') {
          sockets.delete(record.sessionId);
          record.connected = false;
          const statusCode = update.lastDisconnect?.error?.output?.statusCode;
          const loggedOut = statusCode === (baileys.DisconnectReason?.loggedOut ?? 401);
          if (loggedOut) {
            record.status = 'logged_out';
            record.error = 'WhatsApp logged this session out. Existing auth files were kept; generate a new pairing if needed.';
            await persist(record);
            return;
          }
          if (record.status === 'failed') return;
          if ((record.reconnectAttempts || 0) >= reconnectLimit) {
            record.status = 'failed';
            record.error = `Reconnect limit (${reconnectLimit}) reached. Auth files were retained.`;
            await persist(record);
            return;
          }
          record.status = 'reconnecting';
          record.reconnectAttempts = (record.reconnectAttempts || 0) + 1;
          await persist(record);
          const waitMs = Math.min(30_000, 1_000 * (2 ** (record.reconnectAttempts - 1)));
          setTimeout(() => setupSocket(record), waitMs).unref?.();
        }
        if (update.connection === 'connecting') {
          record.status = record.connected ? 'reconnecting' : 'pairing';
          await persist(record);
        }
      });
      if (pairing && !state.creds.registered && record.method === 'code') {
        await new Promise(resolve => setTimeout(resolve, 1200));
        const code = await socket.requestPairingCode(record.phoneNumber);
        record.pairingCode = String(code).match(/.{1,4}/g)?.join('-') || String(code);
        await persist(record);
      }
    } catch (error) {
      logger.error({ id: record.sessionId, err: error }, 'Could not initialize Baileys connection');
      record.status = 'failed';
      record.error = 'Could not initialize WhatsApp connection. Auth files, if any, were retained.';
      await persist(record).catch(() => {});
      if (socket) { try { socket.ws.close(); } catch {} }
      sockets.delete(record.sessionId);
    } finally {
      starting.delete(record.sessionId);
    }
  })();
}

app.get('/api/health', (_req, res) => res.status(200).json({ ok: true, service: 'maker-bot-pair-api' }));

app.post('/api/pair', pairLimit, async (req, res, next) => {
  try {
    const phoneNumber = normalizePhoneNumber(req.body?.phoneNumber);
    if (!phoneNumber) return res.status(400).json({ error: 'phoneNumber must be a valid international number with 6–15 digits.' });
    const method = req.body?.method || 'code';
    if (!['code', 'qr'].includes(method)) return res.status(400).json({ error: 'method must be "code" or "qr".' });
    await fs.mkdir(sessionsDir, { recursive: true, mode: 0o700 });
    const sessionId = newSessionId();
    const importToken = newImportToken();
    const authPath = path.join(sessionsDir, sessionId);
    await fs.mkdir(authPath, { recursive: true, mode: 0o700 });
    const record = {
      sessionId, phoneNumber, method, status: 'pairing', connected: false,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      authPath, importTokenDigest: tokenDigest(importToken),
      importMessageSent: false, reconnectAttempts: 0,
    };
    records.set(sessionId, record);
    importTokens.set(sessionId, importToken);
    await persist(record);
    setupSocket(record, { pairing: true });
    // Pairing code generation may take several seconds; wait briefly while retaining API responsiveness.
    const until = Date.now() + 8_000;
    while (method === 'code' && !record.pairingCode && record.status !== 'failed' && Date.now() < until) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    res.status(202).json({
      sessionId, status: record.status, method,
      ...(record.pairingCode ? { pairingCode: record.pairingCode } : {}),
      ...(record.qr ? { qr: record.qr } : {}),
      ...(method === 'qr' && !record.qr ? { qrPending: true } : {}),
      importToken,
    });
  } catch (error) { next(error); }
});

app.get('/api/status/:sessionId', statusLimit, (req, res) => {
  if (!isSessionId(req.params.sessionId)) return res.status(400).json({ error: 'Invalid sessionId.' });
  const record = records.get(req.params.sessionId);
  if (!record) return res.status(404).json({ error: 'Session not found.' });
  return res.json(publicRecord(record));
});

app.get('/api/session/:sessionId/auth', async (req, res) => {
  const { sessionId } = req.params;
  if (!isSessionId(sessionId)) return res.status(400).json({ error: 'Invalid sessionId.' });
  const record = records.get(sessionId);
  if (!record) return res.status(404).json({ error: 'Session not found.' });
  const match = /^Bearer\s+(.+)$/i.exec(req.get('authorization') || '');
  if (!match || !matchesToken(match[1], record.importTokenDigest)) return res.status(401).json({ error: 'Valid session import token required.' });
  try {
    const entries = await fs.readdir(record.authPath, { withFileTypes: true });
    const files = {};
    for (const entry of entries) {
      if (!entry.isFile() || entry.name === 'record.json' || !/^[a-zA-Z0-9._-]+\.json$/.test(entry.name)) continue;
      const contents = await fs.readFile(path.join(record.authPath, entry.name), 'utf8');
      files[entry.name] = JSON.parse(contents);
    }
    if (!files['creds.json']) return res.status(409).json({ error: 'Credentials are not ready for import yet.' });
    res.set('Cache-Control', 'no-store');
    return res.json({ version: 1, sessionId, files });
  } catch (error) {
    logger.error({ id: sessionId, err: error }, 'Could not read auth state for import');
    return res.status(500).json({ error: 'Could not read auth state.' });
  }
});

app.use((error, _req, res, _next) => {
  if (error?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body.' });
  logger.error({ err: error }, 'Request failed');
  return res.status(500).json({ error: 'Internal server error.' });
});

async function restoreSessions() {
  await fs.mkdir(sessionsDir, { recursive: true, mode: 0o700 });
  for (const entry of await fs.readdir(sessionsDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || !isSessionId(entry.name)) continue;
    const authPath = path.join(sessionsDir, entry.name);
    try {
      const record = JSON.parse(await fs.readFile(path.join(authPath, 'record.json'), 'utf8'));
      if (record.sessionId !== entry.name || !/^[a-f0-9]{64}$/i.test(record.importTokenDigest || '')) continue;
      record.authPath = authPath;
      // There is intentionally no recoverable plaintext token. The user's original token
      // continues to authenticate against the persisted digest after restart.
      records.set(record.sessionId, record);
      let registered = false;
      try {
        const creds = JSON.parse(await fs.readFile(path.join(authPath, 'creds.json'), 'utf8'));
        registered = Boolean(creds.registered);
      } catch {
        // An interrupted/incomplete pairing may not yet have creds.json. Keep every file
        // and restart Baileys with a fresh multi-file state; do not remove the session.
      }
      if (record.status !== 'logged_out' && record.status !== 'failed') {
        setupSocket(record, { pairing: !registered });
      }
    } catch (error) {
      // Malformed metadata does not authorize deleting possibly valid authentication files.
      logger.warn({ id: entry.name, err: error }, 'Session metadata unavailable; preserving files without reconnecting');
    }
  }
}

async function start() {
  if (process.env.NODE_ENV === 'production' && origins.length === 0) throw new Error('ALLOWED_ORIGINS must be configured in production');
  await restoreSessions();
  const port = Number.parseInt(process.env.PORT || '3000', 10);
  const server = app.listen(port, '0.0.0.0', () => logger.info({ port, dataDir }, 'MAKER-BOT Pair API listening'));
  const shutdown = () => {
    server.close(() => {
      for (const id of sockets.keys()) disconnectSocket(id, 'server shutdown');
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
  return server;
}

if (require.main === module) start().catch(error => { logger.fatal(error); process.exit(1); });
module.exports = { app, start, restoreSessions, records, importTokens, publicRecord, persist };
