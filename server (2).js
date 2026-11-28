import crypto from 'node:crypto';
import express from 'express';
import multer from 'multer';
import { createServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listCommands, loadPlugins } from './core/plugins.js';
import { createApiKey, validateSessionEncryptionKey } from './security/crypto.js';
import { createStore } from './storage/postgres.js';
import { BaileysManager } from './whatsapp/baileys-manager.js';

export const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
const here = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(here, '../public');
const { registry: plugins, errors: pluginErrors } = await loadPlugins(path.join(here, 'plugins'));
export const httpServer = createServer(app);
export const io = new SocketIOServer(httpServer, { cors: { origin: process.env.PUBLIC_ORIGIN?.split(',') ?? false } });
let store = null;
let manager = null;
if (process.env.DATABASE_URL) {
  validateSessionEncryptionKey();
  store = createStore();
  await store.migrate();
  manager = new BaileysManager({ store, io, plugins });
  await manager.restore();
}
const mediaUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 }, fileFilter(_req, file, cb) {
  const valid = file.mimetype.startsWith('image/') || file.mimetype === 'audio/mpeg' || file.mimetype === 'audio/mp3';
  cb(valid ? null : new Error('Only image or MP3 media is accepted'), valid);
} });

async function customerForLoginToken(token) {
  if (!token || !store) return null;
  const existing = await store.customerForApiKey(token);
  if (existing) return existing;

  // The owner logs in with MASTER_API_KEY. Create one private owner workspace on first login.
  const expected = Buffer.from(process.env.MASTER_API_KEY ?? '');
  const supplied = Buffer.from(token);
  if (!expected.length || expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) return null;
  return store.createCustomer('MAKER BOT Admin', token);
}

async function requireCustomer(req, res, next) {
  try {
    if (!store) return res.status(503).json({ error: 'Persistent PostgreSQL storage is not configured' });
    const token = req.get('authorization')?.replace(/^Bearer\\s+/i, '');
    if (!token) return res.status(401).json({ error: 'Admin secret key required' });
    const customer = await customerForLoginToken(token);
    if (!customer) return res.status(401).json({ error: 'Admin secret key si sahihi' });
    req.customer = customer;
    return next();
  } catch (error) { return next(error); }
}
async function requireAdmin(req, res, next) {
  const expected = Buffer.from(process.env.MASTER_API_KEY ?? '');
  const supplied = Buffer.from(req.get('x-master-key') ?? '');
  if (!expected.length || expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) return res.sendStatus(401);
  return next();
}
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!store || !token) return next(new Error('Authentication required'));
    const customer = await customerForLoginToken(token);
    if (!customer) return next(new Error('Invalid admin secret key'));
    socket.data.customerId = customer.id;
    return next();
  } catch (error) { return next(error); }
});
io.on('connection', socket => socket.join(`customer:${socket.data.customerId}`));

app.get('/', (_req, res) => res.redirect('/dashboard'));
app.get('/dashboard', (_req, res) => res.sendFile(path.join(publicDir, 'index.html')));
app.get('/health', (_req, res) => res.json({ name: 'MAKER BOT', status: 'ok', engine: 'baileys', storage: Boolean(store), commands: listCommands(plugins).length }));
app.get('/api/plugins', (_req, res) => res.json({ commands: listCommands(plugins).map(({ name, aliases, category, description, usage, permission }) => ({ name, aliases, category, description, usage, permission })), errors: pluginErrors }));

app.post('/api/admin/customers', requireAdmin, async (req, res, next) => {
  try {
    if (!store) return res.status(503).json({ error: 'Persistent storage is not configured' });
    const name = String(req.body?.name ?? '').trim().slice(0, 100);
    if (!name) return res.status(400).json({ error: 'Customer name is required' });
    const apiKey = createApiKey();
    const customer = await store.createCustomer(name, apiKey);
    return res.status(201).json({ customer, apiKey, warning: 'Copy the key now. It cannot be retrieved again.' });
  } catch (error) { return next(error); }
});
app.get('/api/admin/settings', requireAdmin, async (_req, res, next) => {
  try { const settings = await store?.getSettings() ?? {}; return res.json({ ...settings, media: { logo: Boolean(settings.logo), pairingImage: Boolean(settings.pairingImage), music: Boolean(settings.music) } }); }
  catch (error) { return next(error); }
});
app.put('/api/admin/settings', requireAdmin, async (req, res, next) => {
  try {
    const settings = {
      welcomeMessage: typeof req.body?.welcomeMessage === 'string' ? req.body.welcomeMessage.slice(0, 500) : undefined,
      pairingInstructions: typeof req.body?.pairingInstructions === 'string' ? req.body.pairingInstructions.slice(0, 1200) : undefined,
      musicEnabled: typeof req.body?.musicEnabled === 'boolean' ? req.body.musicEnabled : undefined,
    };
    await store?.setSettings(settings);
    return res.json({ ok: true, settings: await store?.getSettings() });
  } catch (error) { return next(error); }
});
app.put('/api/admin/media/:kind', requireAdmin, mediaUpload.single('file'), async (req, res, next) => {
  try {
    if (!store) return res.status(503).json({ error: 'Persistent storage is not configured' });
    const { kind } = req.params;
    if (!['logo', 'pairingImage', 'music'].includes(kind)) return res.sendStatus(404);
    if (!req.file) return res.status(400).json({ error: 'Upload a media file' });
    if (kind === 'music' && !['audio/mpeg', 'audio/mp3'].includes(req.file.mimetype)) return res.status(400).json({ error: 'Music must be an MP3 file' });
    if (kind !== 'music' && !req.file.mimetype.startsWith('image/')) return res.status(400).json({ error: 'This media field requires an image' });
    await store.setMedia(kind, req.file.mimetype, req.file.buffer);
    return res.json({ ok: true, kind });
  } catch (error) { return next(error); }
});
app.delete('/api/admin/media/:kind', requireAdmin, async (req, res, next) => {
  try { await store?.deleteMedia(req.params.kind); return res.sendStatus(204); }
  catch (error) { return next(error); }
});
app.get('/media/:kind', async (req, res, next) => {
  try {
    if (!store) return res.sendStatus(404);
    const media = await store.getMedia(req.params.kind);
    if (!media) return res.sendStatus(404);
    res.set({ 'Content-Type': media.mime_type, 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff' });
    return res.send(media.data);
  } catch (error) { return next(error); }
});
app.get('/api/pairing-guide', async (_req, res, next) => {
  try { return res.json(await store?.getPublicSettings() ?? { welcomeMessage: 'Karibu MAKER BOT', pairingInstructions: '', musicEnabled: false }); }
  catch (error) { return next(error); }
});

app.get('/api/bots', requireCustomer, async (req, res, next) => { try { return res.json({ bots: await store.listBots(req.customer.id) }); } catch (error) { return next(error); } });
app.post('/api/bots', requireCustomer, async (req, res, next) => {
  try { const name = String(req.body?.name ?? '').trim().slice(0, 80); if (!name) return res.status(400).json({ error: 'Bot name is required' }); const bot = await store.createBot(req.customer.id, name); return res.status(201).json({ bot, sessionId: bot.id }); }
  catch (error) { return next(error); }
});
app.get('/api/bots/:id', requireCustomer, async (req, res, next) => {
  try { const bot = await store.getBot(req.customer.id, req.params.id); if (!bot) return res.sendStatus(404); return res.json({ bot, sessionId: bot.id, pairing: await manager?.getPairing(bot.id) ?? null }); }
  catch (error) { return next(error); }
});
app.post('/api/bots/:id/connect', requireCustomer, async (req, res, next) => {
  try { const bot = await store.getBot(req.customer.id, req.params.id); if (!bot) return res.sendStatus(404); return res.status(202).json({ botId: bot.id, sessionId: bot.id, ...await manager.connect(bot) }); }
  catch (error) { return next(error); }
});
app.post('/api/bots/:id/pairing-code', requireCustomer, async (req, res, next) => {
  try {
    const bot = await store.getBot(req.customer.id, req.params.id); if (!bot) return res.sendStatus(404);
    const phoneNumber = String(req.body?.phoneNumber ?? '');
    if (!/^\+?[\d\s()-]{8,20}$/.test(phoneNumber)) return res.status(400).json({ error: 'Provide the account owner number in international format' });
    return res.status(202).json({ botId: bot.id, sessionId: bot.id, ...await manager.connect(bot, { phoneNumber }) });
  } catch (error) { return next(error); }
});
app.post('/api/bots/:id/reconnect', requireCustomer, async (req, res, next) => { try { const bot = await store.getBot(req.customer.id, req.params.id); if (!bot) return res.sendStatus(404); return res.status(202).json({ botId: bot.id, ...await manager.reconnect(bot) }); } catch (error) { return next(error); } });
app.post('/api/bots/:id/disconnect', requireCustomer, async (req, res, next) => { try { const bot = await store.getBot(req.customer.id, req.params.id); if (!bot) return res.sendStatus(404); await manager.disconnect(bot.id, false); return res.json({ ok: true, status: 'disconnected' }); } catch (error) { return next(error); } });
app.delete('/api/bots/:id', requireCustomer, async (req, res, next) => { try { const bot = await store.getBot(req.customer.id, req.params.id); if (!bot) return res.sendStatus(404); await manager.disconnect(bot.id, true).catch(() => {}); await store.deleteBot(req.customer.id, bot.id); return res.sendStatus(204); } catch (error) { return next(error); } });
app.get('/api/bots/:id/logs', requireCustomer, async (req, res, next) => { try { const bot = await store.getBot(req.customer.id, req.params.id); if (!bot) return res.sendStatus(404); return res.json({ logs: await store.getLogs(req.customer.id, bot.id, req.query.limit) }); } catch (error) { return next(error); } });

app.use((error, _req, res, _next) => { console.error('MAKER BOT request failed:', error.message); res.status(500).json({ error: 'Internal server error' }); });
const port = Number(process.env.PORT ?? 3000);
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(here, 'server.js')) {
  httpServer.listen(port, '0.0.0.0', () => console.log(`MAKER BOT listening on ${port}; engine=Baileys; plugins=${plugins.size}`));
  const shutdown = async () => { await manager?.stop(); await store?.close(); httpServer.close(() => process.exit(0)); };
  process.once('SIGINT', shutdown); process.once('SIGTERM', shutdown);
}
