# MAKER BOT

Owner-initiated WhatsApp Web automation using Node.js, Baileys, PostgreSQL and Socket.IO. Baileys is an unofficial integration; use only accounts you own or are authorized to manage. QR codes, pairing codes and customer API keys are account-access secrets.

## Requirements and run

- Node.js 20+
- PostgreSQL 14+ (or Docker Compose)

```sh
cp .env.example .env
# Set POSTGRES_PASSWORD, MASTER_API_KEY and SESSION_ENCRYPTION_KEY
npm install
npm test
npm start
```

Generate secrets: `openssl rand -hex 32` for `MASTER_API_KEY`; `openssl rand -base64 32` for the AES key (must decode to exactly 32 bytes). Keep the AES key stable and private.

With Docker Compose, `.env`'s `POSTGRES_PASSWORD` is used for database and the app connects to hostname `db` automatically:

```sh
docker compose up -d --build
```

## Environment

| Variable | Required | Purpose |
|---|---:|---|
| `PORT` | No | HTTP port, default 3000 |
| `NODE_ENV` | No | Runtime mode |
| `DATABASE_URL` | Yes for sessions | PostgreSQL connection string |
| `POSTGRES_PASSWORD` | Compose | Database password in Compose setup |
| `MASTER_API_KEY` | Yes for provisioning | Secret for customer provisioning endpoint |
| `SESSION_ENCRYPTION_KEY` | Yes with database | Base64-encoded random 32-byte AES-256 key |
| `COMMAND_PREFIX` | No | Command prefix, default `!` |
| `BOT_NAME` | No | Display name |
| `PUBLIC_ORIGIN` | No | Allowed Socket.IO browser origin(s), comma-separated |
| `PGSSLMODE` | No | Set `disable` only for local/trusted PostgreSQL if needed |

## Customer, bot and WhatsApp connection

Provision a customer with the master key (`POST /api/admin/customers` and `x-master-key`). The generated API key is returned once. Authenticated customers use `Authorization: Bearer <key>`.

- `GET/POST /api/bots`: list/create owned bots; UUID is also the session ID.
- `POST /api/bots/:id/connect`: start a real Baileys QR connection; fetch `GET /api/bots/:id` for the short-lived QR data URL.
- `POST /api/bots/:id/pairing-code`: request actual Baileys pairing code using the owner's international number.
- `POST /api/bots/:id/reconnect`, `POST /api/bots/:id/disconnect`, `DELETE /api/bots/:id`.
- `GET /api/bots/:id/logs`; Socket.IO auth uses `{ auth: { token } }` and emits updates only to the tenant room.

The account owner must complete linking in WhatsApp's Linked Devices UI. Live pairing/network behavior requires manual verification with the owner's device; automated tests do not simulate it.

## Plugins and deployment

Add trusted default-export plugin files recursively under `src/plugins/`; each exports `{ name, commands: [{ name, aliases, category, description, usage, execute }] }`. Restart to load. Plugin code runs with server privileges.

- Docker/VPS: `docker compose up -d --build`; keep the DB volume and secrets persistent.
- Render: deploy `render.yaml`; set `MASTER_API_KEY`, `SESSION_ENCRYPTION_KEY`, and `PUBLIC_ORIGIN` secrets.
- Railway: deploy using `railway.json`/Dockerfile, attach PostgreSQL, and set `DATABASE_URL`, `MASTER_API_KEY`, `SESSION_ENCRYPTION_KEY`, and `PORT`.

Run a single application worker: multi-replica session ownership and distributed locking are not implemented. Always deploy behind HTTPS. Cloud API credentials are not required for Baileys.
