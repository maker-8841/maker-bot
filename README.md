# MAKER BOT

MAKER BOT is a WhatsApp Business bot MVP built with Node.js and the official WhatsApp Cloud API.

## Features

- Meta webhook verification
- Incoming text and interactive button handling
- Main menu with customizable actions
- Meta webhook signature verification
- Health endpoint for hosting platforms
- Ready for deployment on Node.js hosting services

## Requirements

- Node.js 20+
- A Meta developer application
- A WhatsApp Cloud API phone number
- Public HTTPS webhook URL

## Setup

```bash
npm install
cp .env.example .env
npm run dev
```

Set these environment variables:

| Variable | Description |
|---|---|
| `PORT` | Server port (default: 3000) |
| `APP_SECRET` | Meta app secret for webhook verification |
| `VERIFY_TOKEN` | Token used during webhook setup |
| `WHATSAPP_TOKEN` | WhatsApp Cloud API access token |
| `WHATSAPP_PHONE_NUMBER_ID` | WhatsApp phone number ID |

Configure the webhook URL as `<public-url>/webhook` and the verification token as `VERIFY_TOKEN`.

## Scripts

```bash
npm start
npm run dev
npm test
```

## API

- `GET /` — service status
- `GET /health` — health check
- `GET /webhook` — Meta webhook verification
- `POST /webhook` — incoming WhatsApp events

## Security

Never commit real credentials or WhatsApp access tokens. Keep them in environment variables or a secret manager.
