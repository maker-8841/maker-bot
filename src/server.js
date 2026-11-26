import crypto from 'node:crypto';
import express from 'express';
import path from 'node:path';

export const app = express();

app.disable('x-powered-by');
app.use('/webhook', express.raw({ type: 'application/json', limit: '1mb' }));
app.use(express.json());

app.get('/', (_req, res) => res.redirect('/dashboard'));
app.get('/dashboard', (_req, res) => {
  res.sendFile(path.resolve('public/index.html'));
});

app.get('/health', (_req, res) => {
  res.json({
    name: 'MAKER BOT',
    status: 'ok',
    whatsappConfigured: Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
  });
});

app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token && token === process.env.VERIFY_TOKEN) {
    return res.status(200).send(String(challenge ?? ''));
  }

  return res.sendStatus(403);
});

export function verifyMetaSignature(rawBody, signature, appSecret) {
  if (!appSecret) return true;
  if (!signature?.startsWith('sha256=')) return false;

  const digest = crypto
    .createHmac('sha256', appSecret)
    .update(rawBody)
    .digest('hex');

  try {
    return crypto.timingSafeEqual(
      Buffer.from(signature.slice(7), 'utf8'),
      Buffer.from(digest, 'utf8'),
    );
  } catch {
    return false;
  }
}

app.post('/webhook', async (req, res) => {
  if (!verifyMetaSignature(req.body, req.get('x-hub-signature-256'), process.env.APP_SECRET)) {
    return res.sendStatus(401);
  }

  let payload;
  try {
    payload = Buffer.isBuffer(req.body) ? JSON.parse(req.body.toString('utf8')) : req.body;
  } catch {
    return res.sendStatus(400);
  }

  if (payload.object !== 'whatsapp_business_account') return res.sendStatus(404);
  res.sendStatus(200);

  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      if (change.field !== 'messages') continue;

      const phoneNumberId = change.value?.metadata?.phone_number_id;
      for (const message of change.value?.messages ?? []) {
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
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to,
      type: 'text',
      text: { preview_url: false, body },
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`WhatsApp API returned ${response.status}: ${details}`);
  }
}

export async function handleIncomingMessage(phoneNumberId, message) {
  const from = message.from;
  if (!from) return;

  const text = (
    message.text?.body
    ?? message.button?.text
    ?? message.interactive?.button_reply?.id
    ?? message.interactive?.button_reply?.title
    ?? ''
  ).trim().toLowerCase();

  let reply;
  switch (text) {
    case '1':
    case 'info':
      reply = 'MAKER BOT — bot rasmi ya WhatsApp Business. Tuma *menu* kurejea kwenye menyu kuu.';
      break;
    case '2':
    case 'help':
      reply = 'Usaidizi: tuma namba 1 kupata taarifa, 2 kwa msaada, au 3 kupata mawasiliano.';
      break;
    case '3':
    case 'contact':
      reply = 'MAWASILIANO\nTukio hili limepokelewa. Msimamizi wa MAKER BOT atakupa mawasiliano yanayofaa.';
      break;
    default:
      reply = 'Karibu MAKER BOT 👋\n\nChagua huduma:\n1️⃣ Taarifa\n2️⃣ Usaidizi\n3️⃣ Mawasiliano\n\nAndika namba husika au *menu*.';
  }

  await sendWhatsAppMessage(phoneNumberId, from, reply);
}

const port = Number(process.env.PORT ?? 3000);

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve('src/server.js')) {
  app.listen(port, '0.0.0.0', () => {
    console.log(`MAKER BOT listening on port ${port}`);
  });
}
