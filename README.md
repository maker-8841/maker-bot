# MAKER BOT — MAKER BOY BLACK

Node.js 20+ WhatsApp bot platform using Baileys, PostgreSQL-backed encrypted sessions, a web dashboard/API, and auto-discovered command plugins.

## Deploy on KataBump
1. Upload the contents of this repository to the repository root (not inside an extra nested folder).
2. Install dependencies with `npm install` (or the panel's reinstall option).
3. Startup command: `npm start` (equivalent to `node server.js`).
4. Configure environment variables from `.env.example` in the hosting panel. `DATABASE_URL`, `MASTER_API_KEY`, and `SESSION_ENCRYPTION_KEY` are required for the persistent dashboard and WhatsApp sessions.
5. Use Node.js 20 or newer.

## Commands
Prefix is `.` by default. Send `.menu`, `.alive`, `.ping`, `.owner`, `.calc 12+8`, `.group`, or `.tagall` in WhatsApp. Group tagging requires group-admin privileges.

Commands are loaded from `src/plugins/`. Each plugin exports a default object with a `commands` array. Only install trusted plugins.

## Important
This project is a clean MAKER implementation inspired by the lightweight command/plugin organization you liked in CypherX. It does not copy CypherX source. Some categories shown in future menu updates (downloaders, AI, anti-delete, etc.) must be implemented and configured before being advertised as working commands.

Never commit `.env`, database credentials, API keys, or WhatsApp session data.
