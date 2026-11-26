# MAKER BOT

MAKER BOT is an extensible Node.js WhatsApp automation starter. The current WhatsApp adapter remains the optional Meta Cloud API webhook in `src/server.js`. A Baileys multi-session engine, QR/pairing endpoints, encrypted session persistence and customer isolation have **not** been implemented. There is no live hosted bot or pairing link in this repository yet.

## Implemented now

- Recursive plugin discovery under `src/plugins/`.
- Command aliases, categories, descriptions, usage, owner checks and per-plugin error isolation.
- Working general commands: `menu`/`help`, `ping`/`alive`, `runtime`, `info`, `support`.
- Calculator plugin with a small arithmetic parser (no `eval`).
- Optional Cloud API webhook with required HMAC signature verification.
- Basic dashboard and health/plugin endpoints.

## Add a plugin

Create a trusted `.js` file under `src/plugins/` or a category directory and restart the service:

```js
export default {
  name: 'custom',
  commands: [{
    name: 'hello', aliases: ['hi'], category: 'general',
    description: 'Reply with a greeting', usage: '!hello',
    async execute({ args }) { return `Hello ${args.join(' ')}`; },
  }],
};
```

Plugins execute server-side JavaScript with the application's permissions; only install code you trust.

## Run and test

Requires Node.js 20+.

```sh
npm install
npm test
npm start
```

Open `http://localhost:3000/dashboard`.

## Optional Cloud API adapter

For Cloud API only, configure `APP_SECRET`, `VERIFY_TOKEN`, `WHATSAPP_TOKEN`, and `WHATSAPP_PHONE_NUMBER_ID` as environment variables and set the Meta callback URL to `https://YOUR-DOMAIN/webhook`. These are not required for plugin tests. Never commit credentials.

## Deployment

Docker and Render templates are included. Set provider environment variables and use HTTPS for any public webhook. Render build uses `npm install` because no lockfile is checked in. Baileys, PostgreSQL, Socket.IO, multi-tenant customer APIs and QR/pairing are not claimed as supported at this stage.
