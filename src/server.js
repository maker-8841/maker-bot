import crypto from 'node:crypto';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dispatchCommand, listCommands, loadPlugins } from './core/plugins.js';

export const app = express();
app.disable('x-powered-by');
app.use('/webhook', express.raw({ type: 'application/json', limit: '1mb' }));
app.use(express.json({ limit: '1mb' }));

const here = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(here, '../public');
const startedAt = Date.now();
const { registry: pluginRegistry, errors: pluginErrors } = await loadPlugins(path.join(here, 'plugins'));
const state = {
  events: [], messages: [],
  menu: {
    '1': 'MAKER BOT — taarifa za huduma. Tuma *menu* kurejea kwenye menyu kuu.',
    '2': 'Usaidizi: tumia namba 1 kwa taarifa, 2 kwa msaada, au 3 kwa mawasiliano.',
    '3': 'MAWASILIANO\nTukio hili limepokelewa na MAKER BOT.',
  },
};

function addEvent(text) {
  state.events.push({ time: new Date().toISOString(), text });
  if (state.events.length > 100) state.events.shift();
}
function formatRuntime(ms) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 86400)}d ${Math.floor(seconds % 86400 / 3600)}h ${Math.floor(seconds % 3600 / 60)}m`;
}

app.get('/', (_req, res) => res.redirect('/dashboard'));
app.get('/dashboard', (_req, res) => res.sendFile(path.join(publicDir, 'index.html')));
app.get('/health', (_req, res) => res.json({
  name: 'MAKER BOT', status: 'ok',
  whatsappConfigured: Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
  commands: listCommands(pluginRegistry).length,
}));
app.get('/api/dashboard', (_req, res) => res.json({
  menu: state.menu,
  messages: state.messages.slice(-100),
  events: state.events,
  commands: listCommands(pluginRegistry).map(({ name, category, description, usage }) => ({ name, category, description, usage })),
  pluginErrors,
  configuration: {
    whatsappToken: Boolean(process.env.WHATSAPP_TOKEN),
    phoneNumberId: Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID),
    appSecret: Boolean(process.env.APP_SECRET),
  },
}));
app.post('/api/dashboard/menu', (req, res) => {
  if (!req.body?.menu || typeof req.body.menu !== 'object' || Array.isArray(req.body.menu)) return res.sendStatus(400);
  state.menu = {};
  for (const [key, value] of Object.entries(req.body.menu)) {
    if (/^[0-9a-z_-]+$/i.test(key) && typeof value === 'string' && value.length <= 2000) state.menu[key] = value;
  }
  addEvent('Menyu ya bot imesasishwa');
  return res.json({ ok: true, menu: state.menu });
});

app.get('/webhook', (req, res) => {
  const { 'hub.mode': mode, 'hub.verify_token': token, 'hub.challenge': challenge } = req.query;
  if (mode === 'subscribe' && token && token === process.env.VERIFY_TOKEN) {
    addEvent('Meta imethibitisha webhook');
    return res.status(200).send(String(challenge ?? ''));
  }
  return res.sendStatus(403);
});

export function verifyMetaSignature(rawBody, signature, appSecret) {
  if (!appSecret) return false;
  if (!Buffer.isBuffer(rawBody) || !signature?.startsWith('sha256=')) return false;
  const digest = crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(signature.slice(7), 'utf8'), Buffer.from(digest, 'utf8'));
  } catch { return false; }
}

app.post('/webhook', async (req, res) => {
  if (!verifyMetaSignature(req.body, req.get('x-hub-signature-256'), process.env.APP_SECRET)) return res.sendStatus(401);
  let payload;
  try { payload = JSON.parse(req.body.toString('utf8')); }
  catch { return res.sendStatus(400); }
  if (payload.object !== 'whatsapp_business_account') return res.sendStatus(404);
  res.sendStatus(200);

  for (const entry of payload.entry ?? []) for (const change of entry.changes ?? []) {
    if (change.field !== 'messages') continue;
    const phoneNumberId = change.value?.metadata?.phone_number_id;
    for (const message of change.value?.messages ?? []) {
      await handleIncomingMessage(phoneNumberId, message).catch(error => {
        console.error('MAKER BOT message handling error:', error.message);
        addEvent(`Jibu halikutumwa: ${error.message}`);
      });
    }
  }
});

async function sendWhatsAppMessage(phoneNumberId, to, body) {
  const token = process.env.WHATSAPP_TOKEN;
  if (!token || !phoneNumberId) throw new Error('WhatsApp API credentials are not configured');
  const response = await fetch(`https://graph.facebook.com/v22.0/${phoneNumberId}/messages`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'text', text: { preview_url: false, body } }),
  });
  if (!response.ok) throw new Error(`WhatsApp API returned ${response.status}: ${await response.text()}`);
}

export async function handleIncomingMessage(phoneNumberId, message) {
  if (!message?.from) return;
  const text = message.text?.body ?? message.button?.text ?? message.interactive?.button_reply?.id ?? message.interactive?.button_reply?.title ?? '';
  const prefix = process.env.COMMAND_PREFIX || '!';
  const runtime = formatRuntime(Date.now() - startedAt);
  const context = {
    registry: pluginRegistry, prefix, runtime,
    botName: process.env.BOT_NAME || 'MAKER BOT', version: process.env.npm_package_version || '2.1.0',
    sender: message.from, isOwner: message.from === (process.env.OWNER_NUMBER || ''),
  };
  let reply = await dispatchCommand({ text, prefix, registry: pluginRegistry, context });
  if (reply === null) {
    const normalized = String(text).trim().toLowerCase().replace(/^\*|\*$/g, '');
    reply = normalized === 'menu' || normalized === 'start'
      ? 'Karibu MAKER BOT 👋\n\nChagua huduma:\n1️⃣ Taarifa\n2️⃣ Usaidizi\n3️⃣ Mawasiliano\n\nTuma !menu kuona amri.'
      : state.menu[normalized] ?? 'Karibu MAKER BOT 👋 Tuma *menu* kuona huduma au !help kuona amri.';
  }
  state.messages.push({ time: new Date().toISOString(), from: message.from, text: String(text).slice(0, 1000) });
  if (state.messages.length > 100) state.messages.shift();
  addEvent(`Ujumbe umepokelewa kutoka ${message.from}`);
  await sendWhatsAppMessage(phoneNumberId, message.from, reply);
  addEvent(`Jibu limetumwa kwa ${message.from}`);
}

const port = Number(process.env.PORT ?? 3000);
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(here, 'server.js')) {
  app.listen(port, '0.0.0.0', () => console.log(`MAKER BOT listening on port ${port}; ${pluginRegistry.size} commands loaded`));
}
