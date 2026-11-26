import crypto from 'node:crypto';
import express from 'express';
import { createServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPlugins, listCommands } from './core/plugins.js';
import { createApiKey } from './security/crypto.js';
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

let store;
let manager;
if (process.env.DATABASE_URL) {
  store = createStore();
  await store.migrate();
  manager = new BaileysManager({ store, io, plugins });
  await manager.restore();
}

async function getCustomer(req, res, next) {
  if (!store) return res.status(503).json({ error: 'Persistent storage is not configured' });
  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Bearer API key required' });
  const customer = await store.customerForApiKey(token);
  if (!customer) return res.status(401).json({ error: 'Invalid API key' });
  req.customer = customer;
  next();
}

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!store || !token) return next(new Error('Authentication required'));
    const customer = await store.customerForApiKey(token);
    if (!customer) return next(new Error('Invalid API key'));
    socket.data.customerId = customer.id;
    next();
  } catch (error) { next(error); }
});
io.on('connection', socket => socket.join(`customer:${socket.data.customerId}`));

app.get('/', (_req, res) => res.redirect('/dashboard'));
app.get('/dashboard', (_req, res) => res.sendFile(path.join(publicDir, 'index.html')));
app.get('/health', (_req, res) => res.json({ name: 'MAKER BOT', status: 'ok', engine: 'baileys', storage: Boolean(store), commands: listCommands(plugins).length }));
app.get('/api/plugins', (_req, res) => res.json({ commands: listCommands(plugins).map(({ name, aliases, category, description, usage, permission }) => ({ name, aliases, category, description, usage, permission })), errors: pluginErrors }));

app.post('/api/admin/customers', async (req, res) => {
  if (!store) return res.status(503).json({ error: 'Persistent storage is not configured' });
  const expected = process.env.MASTER_API_KEY;
  if (!expected || !crypto.timingSafeEqual(Buffer.from(String(req.get('x-master-key') ?? '')), Buffer.from(expected))) return res.sendStatus(401);
  const name = String(req.body?.name ?? '').trim().slice(0, 100);
  if (!name) return res.status(400).json({ error: 'Customer name is required' });
  const apiKey = createApiKey();
  const customer = await store.createCustomer(name, apiKey);
  res.status(201).json({ customer, apiKey, warning: 'Copy the API key now. It cannot be retrieved later.' });
});

app.get('/api/bots', getCustomer, async (req, res) => res.json({ bots: await store.listBots(req.customer.id) }));
app.post('/api/bots', getCustomer, async (req, res) => {
  const name = String(req.body?.name ?? '').trim().slice(0, 80);
  if (!name) return res.status(400).json({ error: 'Bot name is required' });
  const bot = await store.createBot(req.customer.id, name);
  res.status(201).json({ bot, message: 'Bot created. Account owner must explicitly start QR or phone pairing.' });
});
app.get('/api/bots/:id', getCustomer, async (req, res) => {
  const bot = await store.getBot(req.customer.id, req.params.id);
  if (!bot) return res.sendStatus(404);
  res.json({ bot, pairing: await manager.getPairing(bot.id) });
});
app.post('/api/bots/:id/connect', getCustomer, async (req, res) => {
  const bot = await store.getBot(req.customer.id, req.params.id);
  if (!bot) return res.sendStatus(404);
  const result = await manager.connect(bot);
  res.status(202).json({ botId: bot.id, sessionId: bot.id, ...result });
});
app.post('/api/bots/:id/pairing-code', getCustomer, async (req, res) => {
  const bot = await store.getBot(req.customer.id, req.params.id);
  if (!bot) return res.sendStatus(404);
  const phoneNumber = String(req.body?.phoneNumber ?? '');
  const result = await manager.connect(bot, { phoneNumber });
  res.status(202).json({ botId: bot.id, sessionId: bot.id, ...result });
});
app.post('/api/bots/:id/reconnect', getCustomer, async (req, res) => {
  const bot = await store.getBot(req.customer.id, req.params.id);
  if (!bot) return res.sendStatus(404);
  res.status(202).json({ botId: bot.id, ...await manager.reconnect(bot) });
});
app.post('/api/bots/:id/disconnect', getCustomer, async (req, res) => {
  const bot = await store.getBot(req.customer.id, req.params.id);
  if (!bot) return res.sendStatus(404);
  await manager.disconnect(bot.id, false);
  res.json({ ok: true, status: 'disconnected' });
});
app.delete('/api/bots/:id', getCustomer, async (req, res) => {
  const bot = await store.getBot(req.customer.id, req.params.id);
  if (!bot) return res.sendStatus(404);
  await manager.disconnect(bot.id, true).catch(() => {});
  await store.deleteBot(req.customer.id, bot.id);
  res.sendStatus(204);
});
app.get('/api/bots/:id/logs', getCustomer, async (req, res) => {
  const bot = await store.getBot(req.customer.id, req.params.id);
  if (!bot) return res.sendStatus(404);
  res.json({ logs: await store.getLogs(req.customer.id, bot.id, req.query.limit) });
});

const port = Number(process.env.PORT ?? 3000);
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(here, 'server.js')) {
  httpServer.listen(port, '0.0.0.0', () => console.log(`MAKER BOT listening on ${port}; engine=Baileys; plugins=${plugins.size}`));
  const shutdown = async () => { await manager?.stop(); await store?.close(); httpServer.close(() => process.exit(0)); };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}
