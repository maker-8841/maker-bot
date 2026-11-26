# MAKER BOT

MAKER BOT ni WhatsApp Business bot inayotumia **WhatsApp Cloud API rasmi ya Meta**.

## Kinachopatikana

- Dashibodi ya kuonyesha hatua za uunganishaji
- Meta webhook verification
- Uthibitishaji wa webhook kwa `X-Hub-Signature-256`
- Majibu ya maandishi kwa ujumbe wa WhatsApp
- Menyu ya huduma
- `/health` endpoint kwa hosting
- Docker na usanidi wa Render

## Muhimu: uunganishaji wa WhatsApp

MAKER BOT haipokei password, QR, pairing code au WhatsApp session ya akaunti binafsi. Kila namba ya WhatsApp inayotumiwa ni namba ya WhatsApp Business iliyosanidiwa kupitia Meta Developer Console.

## Tumia ndani ya kompyuta

```bash
npm ci
cp .env.example .env
npm run dev
``>

Fungua `http://localhost:3000/dashboard`.

## Environment variables

| Variable | Maelezo |
|---|---|
| `PORT` | Port ya server; hosting huratibu moja kwa moja |
| `APP_SECRET` | App Secret kutoka Meta Developer App |
| `VERIFY_TOKEN` | Token unayochagua na kutumia pia kwenye Meta webhook |
| `WHATSAPP_TOKEN` | WhatsApp Cloud API permanent/access token |
| `WHATSAPP_PHONE_NUMBER_ID` | Phone number ID kutoka WhatsApp Cloud API |

## Weka WhatsApp webhook

1. Host bot kwa HTTPS.
2. Nenda Meta Developer App → WhatsApp → Configuration.
3. Weka Callback URL kama `https://URL-YAKO/webhook`.
4. Weka Verify Token sawa na variable `VERIFY_TOKEN`.
5. Subscribe hadi event ya `messages`.

## Mizinga ya hosting

**Render:** Tumia `render.yaml` au tengeneza Web Service.
**Docker:**

```bash
docker build -t maker-bot .
docker run -p 3000:3000 --env-file .env maker-bot
```

## API

- `GET /dashboard` — dashboard ya uunganishaji
- `GET /health` — health check
- `GET /webhook` — webhook verification
- `POST /webhook` — WhatsApp events

## Security

- Usitumie Personal WhatsApp session au QR scraper.
- Usihifadhi tokeni kwenye GitHub.
- Tumia HTTPS na tokeni za muda mfupi/prefixed permissions.
