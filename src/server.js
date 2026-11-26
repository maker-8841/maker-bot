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
const { registry: plugins, errors: pluginErrors } = await loadPlugins(path.join(here, 'plugins'));
const state = { events: [], messages: [], menu: { '1': 'MAKER BOT bot is running.', '2': 'Contact the bot owner for help.' } };
const startedAt = Date.now();
function log(text) { state.events.push({ time: new Date().toISOString(), text }); if (state.events.length > 100) state.events.shift(); }

app.get('/', (_req, res) => res.redirect('/dashboard'));
app.get('/dashboard', (_req, res) => res.sendFile(path.join(publicDir, 'index.html')));
app.get('/health', (_req, res) => res.json({ name: 'MAKER BOT', status: 'ok', engine: 'cloud-api-optional', commands: listCommands(plugins).length }));
app.get('/api/dashboard', (_req, res) => res.json({ menu: state.menu, messages: state.messages.slice(-100), events: state.events, configuration: { cloudApiConfigured: Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) }, pluginErrors }));
app.get('/api/plugins', (_req, res) => res.json({ commands: listCommands(plugins).map(({ name, aliases, category, description, usage }) => ({ name, aliases, category, description, usage })), errors: pluginErrors }));
app.post('/api/dashboard/menu', (req, res) => {
  if (!req.body?.menu || typeof req.body.menu !== 'object' || Array.isArray(req.body.menu)) return res.sendStatus(400);
  const menu = {};
  for (const [key, value] of Object.entries(req.body.menu)) if (/^[\da-z_-]+$/i.test(key) && typeof value === 'string' && value.length <= 2000) menu[key] = value;
  state.menu = menu; log('Dashboard menu updated'); res.json({ ok: true, menu });
});

function verifyMetaSignature(rawBody, signature) {
  const appSecret = process.env.APP_SECRET;
  if (!appSecret || !Buffer.isBuffer(rawBody) || !signature?.startsWith('sha256=')) return false;
  const expected = crypto.createHmac('sha256', appSecret).update(rawBody).digest();
  let received;
  try { received = Buffer.from(signature.slice(7), 'hex'); } catch { return false; }
  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
}
app.get('/webhook', (req, res) => {
  if (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === process.env.VERIFY_TOKEN && process.env.VERIFY_TOKEN) return res.status(200).send(String(req.query['hub.challenge'] ?? ''));
  res.sendStatus(403);
});
app.post('/webhook', async (req, res) => {
  if (!verifyMetaSignature(req.body, req.get('x-hub-signature-256'))) return res.sendStatus(401);
  let payload;
  try { payload = JSON.parse(req.body.toString('utf8')); } catch { return res.sendStatus(400); }
  if (payload.object !== 'whatsapp_business_account') return res.sendStatus(404);
  res.sendStatus(200);
  for (const entry of payload.entry ?? []) for (const change of entry.changes ?? []) {
    if (change.field !== 'messages') continue;
    for (const message of change.value?.messages ?? []) await handleIncomingMessage(change.value?.metadata?.phone_number_id, message).catch(error => log(`Message handling failed: ${error.message}`));
  }
});

async function sendWhatsAppMessage(phoneNumberId, to, body) {
  if (!process.env.WHATSAPP_TOKEN || !phoneNumberId) throw new Error('Optional Cloud API credentials are not configured');
  const response = await fetch(`https://graph.facebook.com/v22.0/${phoneNumberId}/messages`, {
    method: 'POST', headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'text', text: { body } }),
  });
  if (!response.ok) throw new Error(`Cloud API returned ${response.status}`);
}
export async function handleIncomingMessage(phoneNumberId, message) {
  const from = message?.from;
  if (!from) return;
  const text = message.text?.body ?? message.button?.text ?? message.interactive?.button_reply?.id ?? '';
  const prefix = process.env.COMMAND_PREFIX || '!';
  let reply = await dispatchCommand({ text, prefix, registry: plugins, context: { registry: plugins, prefix, sender: from, isOwner: from === (process.env.OWNER_NUMBER || ''), botName: process.env.BOT_NAME || 'MAKER BOT', version: '2.1.0', runtime: `${Math.floor((Date.now() - startedAt) / 1000)}s` });
  if (reply === null) reply = state.menu[String(text).trim().toLowerCase()] ?? `Karibu MAKER BOT. Tuma ${prefix}menu kuona amri.`;
  state.messages.push({ time: new Date().toISOString(), from, text: String(text).slice(0, 1000) });
  if (state.messages.length > 100) state.messages.shift();
  await sendWhatsAppMessage(phoneNumberId, from, String(reply).slice(0, 4000));
}

const port = Number(process.env.PORT || 3000);
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(here, 'server.js')) app.listen(port, '0.0.0.0', () => console.log(`MAKER BOT listening on ${port}; ${plugins.size} command aliases loaded`));
