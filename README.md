# MAKER BOT — WhatsApp Business bot

MAKER BOT currently provides a self-hostable dashboard and an extensible command engine for the official WhatsApp Cloud API.

## Implemented

- Express server, dashboard and health endpoint.
- Meta webhook verification with required HMAC signature validation.
- Plugin discovery from `src/plugins/`; a new command module is registered on restart without editing the core.
- Command aliases, descriptions, categories, usage metadata and owner permission checks.
- General commands: `menu`/`help`, `ping`, `alive`, `runtime`, `info`, and `support`.
- Menu editor and in-memory event/message dashboard.
- Docker and Render starter configuration.

## Important scope

This version uses Meta's official WhatsApp Cloud API. It does **not** implement WhatsApp Web QR/pairing, personal-account session capture, or multi-customer session hosting. Those are not interchangeable with Cloud API accounts. It also does not yet have customer authentication, PostgreSQL persistence, Socket.IO, or a public hosted instance. Do not treat the dashboard APIs as an authenticated multi-tenant control plane.

## Run locally

Requires Node.js 20+.

```sh
npm install
cp .env.example .env
npm test
npm run dev
```

Open `http://localhost:3000/dashboard`.

## Add a plugin

Create a JavaScript file in `src/plugins/`, export a default object with commands, then restart the server:

```js
export default {
  name: 'custom',
  commands: [{
    name: 'hello',
    aliases: ['hi'],
    category: 'general',
    description: 'Reply with a greeting',
    usage: '!hello',
    async execute({ sender }) { return `Hello ${sender}`; },
  }],
};
```

Plugin failures are isolated at load time and reported via `pluginErrors` in the dashboard API. Plugins execute with the permissions of the Node.js process; install only trusted code.

## Configuration

| Variable | Purpose |
|---|---|
| `PORT` | HTTP port (hosting usually sets this) |
| `APP_SECRET` | Meta app secret; required for webhook POST signature verification |
| `VERIFY_TOKEN` | Secret used for Meta webhook verification |
| `WHATSAPP_TOKEN` | Cloud API access token |
| `WHATSAPP_PHONE_NUMBER_ID` | Cloud API phone number ID |
| `COMMAND_PREFIX` | Command prefix (default `!`) |
| `BOT_NAME` | Display name |
| `OWNER_NUMBER` | Number allowed to use owner-only plugin commands |

Never commit real credentials. Store them in the hosting provider's secret settings.

## WhatsApp setup

Deploy the server to a public HTTPS host, set environment variables, then configure the Meta webhook callback at `https://YOUR-DOMAIN/webhook` and subscribe to `messages`. The dashboard itself is not public until you deploy it. Follow the [Meta Cloud API guide](https://developers.facebook.com/docs/whatsapp/cloud-api/get-started).

## Deploy

The included `render.yaml` is a starter configuration; configure the listed secrets in Render before deployment. `Dockerfile` can be used on a VPS or another container host. The current dashboard state is in-memory and is cleared on restart; configure a database before production use.

## Security and policy

Use only for accounts you own or are authorized to manage. Respect consent, platform terms, rate limits and recipient opt-outs. No unsolicited bulk messaging is implemented. Dashboard routes are not suitable for exposure on a public internet without authentication and authorization.
