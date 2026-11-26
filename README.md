# MAKER BOT — Baileys multi-session platform

MAKER BOT is an owner-authorized WhatsApp Web platform built with Baileys.

## Implemented

- Real QR and phone-number pairing initiation
- Multiple independent bot sessions
- PostgreSQL-backed credentials and logs
- AES-256-GCM encryption for authentication data
- Tenant API-key authentication
- Socket.IO live bot updates
- Recursive plugin discovery
- Render, Railway and Docker/VPS configurations

## Setup

Requires Node.js 20+ and PostgreSQL 14+.

```sh
npm install
cp .env.example .env
npm test
npm start
```

Set `DATABASE_URL`, `MASTER_API_KEY`, and `SESSION_ENCRYPTION_KEY`. Generate the encryption key with:

```sh
openssl rand -base64 32
```

The encryption key must decode to exactly 32 bytes and must remain stable.

## Pairing

Only start pairing for an account you own or are authorized to manage:

```sh
curl -X POST http://localhost:3000/api/bots/BOT_ID/connect \
  -H "Authorization: Bearer CUSTOMER_API_KEY"
```

Or request an owner-initiated phone pairing code:

```sh
curl -X POST http://localhost:3000/api/bots/BOT_ID/pairing-code \
  -H "Authorization: Bearer CUSTOMER_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber":"255700000000"}'
```

Treat QR strings and pairing codes as sensitive account authorization material.

## Deployment

Use `docker-compose.yml` for a VPS, `render.yaml` for Render, or `railway.json` for Railway. Add PostgreSQL and set the secret environment variables. Live pairing requires an owner-controlled WhatsApp account and valid device/network access.

## Plugin example

```js
export default { name: 'custom', commands: [{
  name: 'hello', aliases: ['hi'], category: 'general',
  description: 'Greeting', usage: '!hello',
  async execute({ args }) { return `Hello ${args.join(' ')}`; }
}] };
```
