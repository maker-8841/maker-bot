# MAKER BOT — multi-account WhatsApp automation

Self-hosted Node.js bot platform. **Baileys is the primary WhatsApp Web connector**; Cloud API is not required for pairing. Each account owner must explicitly initiate linking from their authenticated customer API key.

## Implemented engine

- Baileys connector with real QR events and phone-number pairing code requests (not fake QR/session data).
- Unique customer, bot, and session IDs.
- PostgreSQL storage for customers, bot status/logs, credentials and Signal keys.
- AES-256-GCM encryption for persisted auth credentials and key values.
- API-key authentication and tenant-scoped bot operations.
- Owner-initiated connect, pairing, status, disconnect/logout, reconnect and delete endpoints.
- Socket.IO connection events scoped to the authenticated customer.
- Recursive plugin discovery, aliases, categories, permissions, usage and isolated load failures.
- Customer-controlled deployment with Docker/Render/Railway/VPS templates.

## Important constraints

- Baileys is an unofficial WhatsApp Web integration. Review WhatsApp terms and Baileys' own documentation; use only accounts you own or are authorized to manage. WhatsApp may restrict or log out unofficial clients.
- QR and pairing codes grant access to the account. Only the account owner should scan/enter them. They are returned only to an authenticated tenant and are short-lived in application memory.
- This project does not claim that the full deployment has been run against a live WhatsApp account. Live pairing needs a configured PostgreSQL database, encryption key, internet access and an owner-controlled device.
- Plugins are trusted server-side code and can access process resources; do not install untrusted plugin files.

## Requirements and setup

Node.js 20+ and PostgreSQL 14+.

```sh
npm install
cp .env.example .env
# Set DATABASE_URL, MASTER_API_KEY and SESSION_ENCRYPTION_KEY
npm test
npm start
```

Generate secrets:

```sh
openssl rand -base64 32  # SESSION_ENCRYPTION_KEY (exactly 32 decoded bytes)
openssl rand -hex 32     # MASTER_API_KEY
```

Create a customer using the master key:

```sh
curl -X POST http://localhost:3000/api/admin/customers \
  -H 'content-type: application/json' -H "x-master-key: $MASTER_API_KEY" \
  -d '{"name":"MAKER BOY"}'
```

Save the returned API key securely; it is shown once. Use it as `Authorization: Bearer <customer-api-key>`.

## Connect an account you own

Create a bot, then explicitly begin QR linking:

```sh
curl -X POST http://localhost:3000/api/bots -H "Authorization: Bearer $CUSTOMER_API_KEY" \
  -H 'content-type: application/json' -d '{"name":"My MAKER BOT"}'

curl -X POST http://localhost:3000/api/bots/BOT_UUID/connect \
  -H "Authorization: Bearer $CUSTOMER_API_KEY"
```

Read `GET /api/bots/BOT_UUID` to retrieve a short-lived QR data URL, or listen for authenticated Socket.IO `bot:update` event `qr`. To request phone pairing, explicitly post the account owner's international number to `POST /api/bots/BOT_UUID/pairing-code` with JSON `{"phoneNumber":"<country-code-and-number>"}`. Complete the displayed code in WhatsApp's Linked Devices flow. Do not share QR codes or pairing codes.

Delete a bot using `DELETE /api/bots/BOT_UUID`; this logs out and removes encrypted auth state, keys and logs.

## API summary

- `POST /api/admin/customers` — provision a tenant, protected by `x-master-key`.
- `POST /api/bots`, `GET /api/bots` — create/list own bots.
- `POST /api/bots/:id/connect` — real QR login initiated by owner.
- `POST /api/bots/:id/pairing-code` — owner-initiated phone pairing.
- `GET /api/bots/:id` — status plus short-lived pairing material.
- `POST /api/bots/:id/reconnect`, `POST /api/bots/:id/disconnect`.
- `DELETE /api/bots/:id` — logout and delete persisted state.
- `GET /api/bots/:id/logs` — tenant-scoped logs.
- `GET /api/plugins`, `GET /health`.

All customer endpoints require a tenant API key. Bot reads, logs and mutations use customer ID in the database predicate to prevent cross-tenant access. Keep the master key and customer keys private, enforce HTTPS at the hosting layer, and restrict dashboard/API origin.

## Add a plugin

Add a trusted JavaScript file under `src/plugins/` or a category subdirectory. Restart the service to load it.

```js
export default {
  name: 'custom',
  commands: [{
    name: 'hello', aliases: ['hi'], category: 'general',
    description: 'Reply with a greeting', usage: '!hello',
    async execute({ sender }) { return `Hello ${sender}`; },
  }],
};
```

## Deployments

- **Docker/VPS:** `docker compose up -d --build`; mount a persistent database volume or use managed PostgreSQL.
- **Render:** use `render.yaml`, configure secrets, and attach PostgreSQL. Use a persistent instance for long-lived WebSocket connections.
- **Railway:** use `railway.json`, add PostgreSQL, set the same environment variables and deploy the Dockerfile.

Keep `SESSION_ENCRYPTION_KEY` stable. If it is lost, encrypted sessions cannot be restored. Back up PostgreSQL securely. Do not run multiple replicas without a distributed socket/session ownership strategy; this MVP expects one application worker.

## Optional Cloud API

Cloud API can be added as a separate connector later; it is not needed for this Baileys engine. No Meta App Secret or Phone Number ID is required for Baileys account pairing.

## Tests

`npm test` covers encryption, plugin loading/dispatch, ownership guards and API route behavior. Live WhatsApp pairing cannot be tested without an owner device and valid network access.
