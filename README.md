# MAKER BOT

MAKER BOT is a WhatsApp multi-session service. Each customer gets a private API key and isolated bot sessions. WhatsApp is connected only when the account owner approves it through the QR code or WhatsApp pairing code.

## Requirements

- Node.js 20 or newer
- PostgreSQL database (persistent; do not use an ephemeral filesystem for WhatsApp sessions)
- Environment variables: `DATABASE_URL`, `MASTER_API_KEY`, `SESSION_ENCRYPTION_KEY`

Generate secrets locally:

```bash
openssl rand -hex 32
openssl rand -base64 32
```

Use the first output as `MASTER_API_KEY` and the second as `SESSION_ENCRYPTION_KEY`. Do not change `SESSION_ENCRYPTION_KEY` after sessions have been stored, or those sessions cannot be decrypted.

## Run locally

```bash
cp .env.example .env
npm install
npm start
```

Set valid PostgreSQL credentials in `.env`. Open `http://localhost:3000/dashboard`.

## Deploy on a platform you choose

The application is not locked to Render. Deploy the same Git repository on any Node 20 or Docker host that supports a persistent PostgreSQL database and environment variables:

- **Render:** use the included `render.yaml` Blueprint. It provisions the web service and PostgreSQL database.
- **Railway:** deploy from this repository using the included `Dockerfile`/`railway.json`; add a PostgreSQL service and set `DATABASE_URL` to its connection URL.
- **Heroku:** deploy from this repository using the included `Procfile`; attach a PostgreSQL add-on and set the three required secrets in Config Vars.
- **Other hosts:** build the included `Dockerfile`, expose port `3000` (or the host-provided `PORT`), and configure the same environment variables.

Every platform deployment is a separate installation controlled by its owner. The bot dashboard itself does not secretly deploy applications into a customer's Render/Railway/Heroku account; each user chooses and authorizes deployment on the hosting platform they control.

## First admin setup

1. Set `MASTER_API_KEY` and `SESSION_ENCRYPTION_KEY` in the hosting platform's secret/environment settings.
2. Deploy and wait for `/health` to return `status: ok` and `storage: true`.
3. Open `/dashboard`, tap **Admin**, enter `MASTER_API_KEY`, then open Admin settings.
4. Under **Tengeneza akaunti ya mtumiaji**, enter the customer name and create an API key. Copy it immediately; it is shown only once.
5. Give that customer the API key securely. They open `/dashboard`, enter the key, create a bot, and connect using QR or pairing code. The API endpoint `POST /api/admin/customers` remains available for automated provisioning.

## Music and pairing instructions

Admin can upload an MP3 under Admin media/settings. Browsers generally block automatic audio playback until the user taps Play, so the dashboard provides a Play control. Add the audio file only after you have selected the music you own or have permission to use.

## Security notes

- Never commit `.env`, API keys, GitHub tokens, WhatsApp session files, or database passwords.
- If a token was ever committed or shared, revoke it and remove it from the repository history where possible.
- PostgreSQL must be persistent and backed up. Do not put `SESSION_ENCRYPTION_KEY` in source code.
- Each customer API key is stored as a SHA-256 hash; WhatsApp auth material is encrypted using AES-256-GCM.

## Render Free plan warning
The included Blueprint uses free web and Postgres instances for a trial deployment. Render free web services can spin down after 15 minutes idle, and free Render Postgres databases expire after 30 days. Do not use this free database for long-term WhatsApp sessions or production customer data. Upgrade or connect a durable external PostgreSQL database before real customer use. See `MWONGOZO-WA-KUDEPLOY-RENDER.md` for the Swahili deployment steps.


## API Key TEST

Baada ya deploy, fuata `MWONGOZO-WA-API-KEY-TEST.md` kupata `MASTER_API_KEY` kutoka Render na kutengeneza API key ya mteja (`mb_...`) kupitia Admin.
