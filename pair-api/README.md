# MAKER-BOT Pairing API

Standalone Node.js 22 service using the same Baileys fork as the bot (`github:MLILA17/Dml-Baileys1.git`). It writes its multi-file auth state under `PAIR_DATA_DIR/sessions/<uuid>/`; it never shares or deletes the bot's `Dml/Session` directory.

## Render deployment

1. Create a **Web Service** from this repository. Set the service root directory to `pair-api`.
2. Use Node **22**; Build command: `npm install`; Start command: `npm start`.
3. Add a persistent disk mounted at `/var/data`. Set `PAIR_DATA_DIR=/var/data`. Do not deploy this service with an ephemeral disk if sessions must survive deploys/restarts.
4. Set `ALLOWED_ORIGINS` to the exact HTTPS origin(s) of the Lovable pairing site, comma-separated, no trailing slash. The existing repository does not contain that Lovable site, so its origin cannot be inferred here.
5. Set `PAIRING_MESSAGE` optionally to customize the WhatsApp message sent after a connection. Render provides `PORT`.
6. Configure the Render health check path as `/api/health`.

No deployment URL is assumed. Once Render assigns one, use that origin as the frontend API base URL.

## Environment

| Variable | Required | Meaning |
| --- | --- | --- |
| `PAIR_DATA_DIR` | Production required | Persistent data root, e.g. `/var/data`; defaults to `./data` locally. |
| `ALLOWED_ORIGINS` | Production required | Comma-separated exact browser origins allowed by CORS. |
| `PORT` | Render supplies | HTTP listen port; defaults to 3000 locally. |
| `PAIRING_MESSAGE` | No | Optional text prefix for the successful-link message. |
| `PAIR_MAX_RECONNECTS` | No | Maximum consecutive reconnects per live session; defaults to 5. |
| `PAIR_RATE_LIMIT_WINDOW_MS` | No | Pair-request rate-limit window; defaults to 900000 (15 minutes). |
| `PAIR_RATE_LIMIT_MAX` | No | Pair requests per IP/window; defaults to 5. |
| `PAIR_STATUS_RATE_LIMIT_MAX` | No | Status requests per IP/window; defaults to 60. |

Keep the disk private and restrict access to the Render service. Baileys auth files are highly sensitive credentials. Back up the disk securely. Do not mount it as static/public files. Only SHA-256 digests of import tokens are persisted; the original token is returned once in the pair response and may be sent over the paired WhatsApp connection while it remains in process memory. The same token continues to authenticate after restarts because the digest is stored.

## API contract (`VITE_PAIR_API_URL`)

Set `VITE_PAIR_API_URL` to the deployed service origin only (for example `https://<your-render-service>.onrender.com`; do not include `/api`). The repo contains no Lovable pairing frontend to configure or validate directly.

### `GET /api/health`

Returns `200 { "ok": true, "service": "maker-bot-pair-api" }` when the service is running.

### `POST /api/pair`

JSON request: `{ "phoneNumber": "254712345678", "method": "code" }` or `{ "phoneNumber": "254712345678", "method": "qr" }`. Phone numbers must be international digits, optionally prefixed `+`, 6–15 digits after normalization. `method` defaults to `code`.

Returns `202` with `{ "sessionId": "<uuid>", "status": "pairing", "method": "code", "pairingCode": "...", "importToken": "..." }` for code mode or `{ "sessionId": "<uuid>", "status": "pairing", "method": "qr", "qr": "data:image/png;base64,...", "importToken": "..." }` in QR mode (QR can be pending). Store the import token privately; it is not returned by status or persisted in plaintext.

### `GET /api/status/:sessionId`

Returns a safe allowlisted subset of status metadata: session ID, status, method, connection state, timestamps, pairing code/QR, generic error, reconnect attempts, and whether import details were sent. It excludes phone number, auth paths, token digest, and import token. Poll with a modest interval (e.g. 3–5 seconds).

### Bot auth import (additional private endpoint)

The linked WhatsApp number can receive the `sessionId` and `importToken` if pairing completes in the same process. Existing MAKER-BOT `Auth/auth.js` supports importing the **complete multi-file state** when all of `SESSION=<sessionId>`, `PAIR_API_URL=<API origin>`, and `PAIR_API_TOKEN=<importToken>` are set. It calls `GET /api/session/:sessionId/auth` with bearer authorization and writes the returned `files` into `Dml/Session`. Existing Base64 `SESSION`-as-creds behavior remains supported. The token grants access to that session's credentials: treat it like a password and never put it in a public frontend, logs, or source control. The import endpoint requires the token.

After a process restart, the token cannot be sent again by WhatsApp because only its digest is persisted; the original user-held token remains valid for authenticated import. Incomplete pairings are restored without deleting auth files; unregistered/incomplete sessions resume pairing. Do not run two Baileys clients at once with the same WhatsApp auth state. Before starting the existing bot with imported credentials, stop/disable this pairing service's connection to that same account (or use a separate WhatsApp account); concurrent clients can disconnect each other. The existing bot's `Dml/index.js` is referenced by root `index.js` but absent from the tracked repository tree, so end-to-end verification of its startup/import sequence is not possible from this repository snapshot.

## Local checks

From `pair-api/`: `npm install`, `npm test`, `npm start`; check `curl http://localhost:3000/api/health`. Real pairing requires a reachable WhatsApp account and must be tested manually by the account owner. Tests do not claim a live WhatsApp pairing succeeded.
