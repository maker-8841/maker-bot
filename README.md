# MAKER BOT — Baileys multi-session platform

MAKER BOT is a self-hosted Node.js WhatsApp Web platform using Baileys for owner-authorized accounts.

## Implemented

- Real Baileys QR and phone pairing initiation.
- Unique customer, bot and session IDs.
- PostgreSQL persistence and AES-256-GCM encrypted auth credentials.
- Tenant API-key authentication and customer-scoped operations.
- Socket.IO live QR and connection updates.
- Recursive plugin discovery and command dispatch.
- Render, Railway and Docker/VPS deployment configurations.
- Disconnect, logout and delete with stored-state cleanup.

## Setup

Node.js 20+, PostgreSQL 14+

```sh
npm install
cp .env.example .env
npm test
npm start
```

Generate a 32-byte encryption key:

```sh
openssl rand -base64 32
```

Set `DATABASE_URL`, `SESSION_ENCRYPTION_KEY` and `MASTER_API_KEY`. `DATABASE_URL` enables the server; without it, `/health` and plugin APIs run but bot APIs return storage-not-configured.

## Customer API

Create a customer using the master key, then retain the returned API key. Use it as `Authorization: Bearer <key>`.

```sh
curl -X POST http://localhost:3000/api/admin/customers \
  -H 'x-master-key: YOUR_MASTER_API_KEY' -H 'content-type: application/json' \
  -d '{"name":"MAKER BOY"}'

curl -X POST http://localhost:3000/api/bots \
  -H 'Authorization: Bearer CUSTOMER_API_KEY' -H 'content-type: application/json' \
  -d '{"name":"My Bot"}'

curl -X POST http://localhost:3000/api/bots/BOT_ID/connect \
  -H 'Authorization: Bearer CUSTOMER_API_KEY'
```

For pairing by phone number:

```sh
curl -X POST http://localhost:3000/api/bots/BOT_ID/pairing-code \
  -H 'Authorization: Bearer CUSTOMER_API_KEY' -H 'content-type: application/json' \
  -d '{"phoneNumber":"255700000000"}'
```

Do not expose pairing materials publicly. The account owner must complete the QR/pairing action in WhatsApp's Linked Devices flow.

## Plugins

Place trusted JavaScript plugins under `src/plugins/`, including category subdirectories:

```js
export default { name: 'custom', commands: [{
  name: 'hello', aliases: ['hi'], category: 'general',
  description: 'Greeting', usage: '!hello',
  async execute({ args }) { return `Hello ${args.join(' ')}`; }
}] };
```

Restart the process after adding or changing plugins.

## Deployment

- `docker-compose.yml` runs app and PostgreSQL.
- `render.yaml` adds a Docker web service and PostgreSQL database.
- `railway.json` deploys the Dockerfile; add PostgreSQL and set secrets.
- On VPS, run Docker Compose behind HTTPS and use a persistent database volume.

Keep `SESSION_ENCRYPTION_KEY` stable. Back up PostgreSQL securely. Live WhatsApp behavior is subject to WhatsApp terms and restrictions.
