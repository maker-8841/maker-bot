# MAKER BOT

MAKER BOT is an owner-initiated WhatsApp Web bot platform using Node.js, Baileys, PostgreSQL and Socket.IO. Baileys is an unofficial integration; use only accounts you own or are authorized to manage and review applicable WhatsApp terms. QR codes and pairing codes grant account access: never share them.

## Repository status

Implemented in this repository: plugin discovery/dispatch, calculator and general commands, Baileys socket manager, real QR rendering from Baileys QR events, owner-initiated pairing-code request, encrypted PostgreSQL auth storage, tenant-scoped REST routes, Socket.IO customer rooms, and Docker/Render/Railway configuration. A live WhatsApp handshake and production deployment require your database, secrets, hosting, network access and account-owner device; those cannot be validated from this repository tool.

## Requirements and start

Node.js 20+ and PostgreSQL 14+.

```sh
cp .env.example .env
# Set DATABASE_URL, MASTER_API_KEY and SESSION_ENCRYPTION_KEY
npm install
npm test
npm start
```

Generate values:

```sh
openssl rand -hex 32       # MASTER_API_KEY
openssl rand -base64 32    # SESSION_ENCRYPTION_KEY (must decode to 32 bytes)
```

Keep the encryption key stable and private. Losing it makes encrypted sessions unrecoverable. Do not expose the API publicly without HTTPS and keep customer API keys secret.

## Provision a customer and create a bot

The master key provisions customer API keys; copy the returned key since only its hash is stored.

```sh
curl -X POST http://localhost:3000/api/admin/customers \
  -H "x-master-key: $MASTER_API_KEY" -H 'content-type: application/json' \
  -d '{"name":"MAKER BOY"}'

curl -X POST http://localhost:3000/api/bots \
  -H "Authorization: Bearer $CUSTOMER_API_KEY" -H 'content-type: application/json' \
  -d '{"name":"My bot"}'
```

## Owner-initiated pairing

QR connection:

```sh
curl -X POST http://localhost:3000/api/bots/BOT_UUID/connect \
  -H "Authorization: Bearer $CUSTOMER_API_KEY"
curl http://localhost:3000/api/bots/BOT_UUID \
  -H "Authorization: Bearer $CUSTOMER_API_KEY"
```

For numeric phone pairing, submit the account owner's international number to `POST /api/bots/BOT_UUID/pairing-code` with JSON `{"phoneNumber":"255700000000"}`. Complete the code in WhatsApp's Linked Devices flow. Pairing data is short-lived and only available to that tenant's authenticated API key.

Other APIs: `GET /api/bots`, `GET /api/bots/:id/logs`, `POST /api/bots/:id/reconnect`, `POST /api/bots/:id/disconnect`, and `DELETE /api/bots/:id` (logout and delete). Socket.IO clients authenticate with `{auth:{token: CUSTOMER_API_KEY}}`; updates are emitted to that customer's room only.

## Plugins

Place trusted JavaScript plugin modules recursively under `src/plugins/`. Restart the process to load additions:

```js
export default {
  name: 'example',
  commands: [{
    name: 'hello', aliases: ['hi'], category: 'general',
    description: 'Say hello', usage: '!hello',
    async execute({ args }) { return `Hello ${args.join(' ')}`; },
  }],
};
```

Plugins run with server process privileges. Only install reviewed code. The built-in calculator parser does not use `eval`.

## Deployment

- Local/VPS: `docker compose up -d --build`, with `.env` values and persistent PostgreSQL volume.
- Render: deploy `render.yaml`; set `MASTER_API_KEY` and `SESSION_ENCRYPTION_KEY` in secrets.
- Railway: deploy Dockerfile via `railway.json`, add PostgreSQL, set the same secrets and `DATABASE_URL`.
- Use one application worker for this MVP. Multiple replicas require distributed session ownership/locking, which is not included.

## Validation notes

Automated tests cover plugin dispatch, cryptographic envelope behavior and HTTP starter routes. They cannot establish a live WhatsApp session; pairing must be manually tested by the account owner. Baileys compatibility can vary with WhatsApp Web changes.
