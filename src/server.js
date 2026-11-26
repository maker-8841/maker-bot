import crypto from 'node:crypto';
import express from 'express';

export const app = express();

app.use('/webhook', express.raw({ type: 'application/json', limit: '1mb' }));
app.use(express.json());

app.get('/', (_req, res) => {
  res.json({ name: 'MAKER BOT', status: 'running' });
});

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === process.env.VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }

  return res.sendStatus(403);
});

function verifyMetaSignature(req) {
  const appSecret = process.env.APP_SECRET;
  if (!appSecret) return true;

  const signature = req.get('x-hub-signature-256');
  if (!signature?.startsWith('sha256=')) return false;

  const digest = crypto
    .createHmac('sha256', appSecret)
    .update(req.body)
    .digest('hex');

  return crypto.timingSafeEqual(
    Buffer.from(signature.slice(7), 'utf8'),
    Buffer.from(digest, 'utf8'),
  );
}

app.post('/webhook', async (req, res) => {
  if (!verifyMetaSignature(req)) return res.sendStatus(401);

  let payload;
  try {
    payload = typeof req.body === 'string' || Buffer.isBuffer(req.body)
      ? JSON.parse(req.body.toString('utf8'))
      : req.body;
  } catch {
    return res.sendStatus(400);
  }

  if (payload.object !== 'whatsapp_business_account') return res.sendStatus(404);

  res.sendStatus(200);

  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const messages = change.value?.messages ?? [];
      for (const message of messages) {
        const phoneNumberId = change.value.metadata?.phone_number_id;
        await handleIncomingMessage(phoneNumberId, message).catch((error) => {
          console.error('MAKER BOT message handling error:', error.message);
        });
      }
    }
  }
});

async function sendWhatsAppMessage(phoneNumberId, to, body) {
  const token = process.env.WHATSAPP_TOKEN;
  if (!token || !phoneNumberId) throw new Error('WhatsApp API credentials are not configured');

  const response = await fetch(`https://graph.facebook.com/v22.0/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'text', text: { body } }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`WhatsApp API returned ${response.status}: ${details}`);
  }
}

export async function handleIncomingMessage(phoneNumberId, message) {
  const from = message.from;
  if (!from) return;

  const text = message.text?.body?.trim().toLowerCase()
    ?? message.button?.text?.trim().toLowerCase()
    ?? message.interactive?.button_reply?.id
    ?? '';

  let reply;
  switch (text) {
    case '1':
    case 'info':
      reply = 'MAKER BOT — huduma ya WhatsApp ya kiotomatiki. Tuma *menu* kurejea kwenye menyu kuu.';
      break;
    case '2':
    case 'help':
      reply = 'Usaidizi: tuma amri zilizoorodheshwa katika menyu. Kwa msaada wa mtu, tutakuunganisha na timu ya biashara.';
      break;
    case '3':
    case 'contact':
      reply = 'Umechagua mawasiliano. Msaada utafuatiliwa hapa na mshirika halali wa MAKER BOT.';
      break;
    default:
      reply = 'Karibu MAKER BOT 👋\n\nChagua huduma:\n1️⃣ Taarifa\n2️⃣ Usaidizi\n3️⃣ Mawasiliano\n\nAndika namba husika au *menu*.';
  }

  await sendWhatsAppMessage(phoneNumberId, from, reply);
}

const port = Number(process.env.PORT ?? 3000);

if (process.argv[1]?.endsWith('/src/server.js')) {
  app.listen(port, () => console.log(`MAKER BOT listening on port ${port}`));
}
