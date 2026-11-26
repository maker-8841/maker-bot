# MAKER BOT

MAKER BOT ni jukwaa kamili la mwanzo la WhatsApp Business lenye dashboard ya usimamizi na **WhatsApp Cloud API rasmi ya Meta**.

## Vipengele

- Dashibodi ya dashboard ya kisasa kwa kompyuta na simu
- Muhtasari wa bot, API na ujumbe
- Usimamizi wa menyu na majibu kwa muda halisi
- Webhook ya Meta yenye uthibitishaji wa signature
- Kumbukumbu ya matukio na ujumbe katika runtime
- API ya afya kwa huduma za hosting
- Docker na usanidi wa Render

## Kikomo cha muundo

Hii ni toleo la WhatsApp Business API rasmi. Haitumii pairing code, QR ya WhatsApp Web au WhatsApp session ya akaunti binafsi.

## Kuendesha ndani

```bash
npm ci
cp .env.example .env
npm run dev
```

Fungua `http://localhost:3000/dashboard`.

## Environment variables

| Variable | Maelezo |
|---|---|
| `PORT` | Port ya server |
| `APP_SECRET` | App Secret ya Meta |
| `VERIFY_TOKEN` | Verification token ya webhook |
| `WHATSAPP_TOKEN` | Permanent/access token ya WhatsApp |
| `WHATSAPP_PHONE_NUMBER_ID` | Phone number ID ya WhatsApp Cloud API |

## Kuweka Meta webhook

1. Host MAKER BOT kwa HTTPS.
2. Fungua Meta Developer App na WhatsApp configuration.
3. Weka callback URL `https://YOUR-DOMAIN/webhook`.
4. Weka Verify Token sawa na `VERIFY_TOKEN`.
5. Subscribe kwenye event ya `messages`.

## Ku-host

Render imejengwa tayari kupitia `render.yaml`. Pia unaweza kutumia Docker:

```bash
docker build -t maker-bot .
docker run --env-file .env -p 3000:3000 maker-bot
```

## API

- `GET /dashboard`
- `GET /api/dashboard`
- `POST /api/dashboard/menu`
- `GET /health`
- `GET /webhook`
- `POST /webhook`

## Usalama

- Tokeni zisiwe kwenye repository.
- Tumia environment variables au secret manager.
- Hashi/secret kwa webhook kwenda kwa Meta.
- Unaweza kuongeza database na authentication kabla ya kuweka dashboard kwa watumiaji wengi.
