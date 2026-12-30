<div align="center">

<img src="public/maker-bot-logo.svg" width="420" alt="MAKER-BOT logo">

# MAKER-BOT

**Smart WhatsApp Automation • Built in Tanzania 🇹🇿**

A multi-purpose WhatsApp automation bot built with Node.js and Baileys. Pair your WhatsApp device, run the bot on a supported Node.js host, and use commands to automate everyday tasks.

![Node.js](https://img.shields.io/badge/Node.js-22.x-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![WhatsApp](https://img.shields.io/badge/WhatsApp-Multi--Device-25D366?style=for-the-badge&logo=whatsapp&logoColor=white)
![Made in Tanzania](https://img.shields.io/badge/Made%20in-Tanzania-00A86B?style=for-the-badge)

</div>

---

## ✨ What MAKER-BOT can do

- **WhatsApp pairing:** connect a WhatsApp account using the project's pairing service and session workflow.
- **Automation:** command-based tools, auto-replies and configurable bot behaviour.
- **Group utilities:** helpful commands for group information and management.
- **AI and media tools:** supported AI, voice, search and media commands, depending on the configured API keys.
- **Channel tools:** channel-related publishing and quiz/poll workflows where enabled.
- **Status and diagnostics:** check bot availability, response speed, uptime and host information.
- **Multi-platform hosting:** deploy on a compatible Node.js host; configure the host's start command and environment variables.

> Available commands and optional features depend on the current code, host configuration and third-party API availability. Use `.menu` inside WhatsApp to see the commands enabled on your running bot.

## 🚀 Get started

### 1. Pair your WhatsApp device

Open the official MAKER-BOT pairing service:

<div align="center">

[![Open Pairing Service](https://img.shields.io/badge/OPEN_PAIRING_SERVICE-25D366?style=for-the-badge&logo=whatsapp&logoColor=white)](https://maker-pairing.onrender.com)

</div>

Follow the pairing page instructions. Keep your session credentials private. Never publish or share your session ID or authentication files.

### 2. Deploy the bot

You need a host that supports **Node.js 22** and persistent storage for the WhatsApp authentication session.

- **Heroku:** [Open the Heroku deployment flow](https://dashboard.heroku.com/new-app?template=https://github.com/maker-8841/maker-bot).
- **Other compatible hosts:** connect this repository to your provider, install dependencies with `npm install`, and use `npm start` as the start command.

Add the environment variables required by the features you enable. Do not commit API keys, passwords, session files or private credentials to GitHub.

### 3. Start using commands

Send these commands to your connected bot:

| Command | Purpose |
| --- | --- |
| `.menu` | Open the main command menu |
| `.fullmenu` | Browse the full command list by category |
| `.alive` | Check whether the bot is running |
| `.ping` | Check response and host diagnostics |
| `.help` | Show help, when enabled |

The configured prefix may be different from `.`. Check the bot's menu for the active prefix.

## ⚙️ Configuration and safety

- Use Node.js **22.x**.
- Keep the WhatsApp session/authentication directory persistent on your host.
- Store API credentials in the host's private environment-variable settings.
- Do not upload `.env`, session credentials, private keys or tokens to public repositories.
- Back up your session securely before changing hosting providers.
- Optional AI, voice, media and external-service features may require their own API keys and may be subject to provider limits.

## 🧰 Troubleshooting

- **Bot does not connect:** confirm the host is running, the session is present and the pairing is still valid.
- **Commands do not respond:** check the host logs, confirm the bot is online and use the correct command prefix.
- **An AI/voice feature fails:** check its API key, provider status, quota and network access.
- **Bot disconnects after restart:** check whether the host preserves the authentication/session directory between restarts.

When reporting an issue, share the relevant error log only. Remove phone numbers, tokens, API keys and session data first.

## 📣 Project and community

- **Source code:** [maker-8841/maker-bot](https://github.com/maker-8841/maker-bot)
- **WhatsApp Channel:** [Follow MAKER-BOT updates](https://whatsapp.com/channel/0029VbBxpbWGehEFobmStf1s)
- **Pairing service:** [maker-pairing.onrender.com](https://maker-pairing.onrender.com)

## 👨‍💻 Credits

**MAKER-BOT — Maker Tech**  
Tanzania 🇹🇿

Built to make WhatsApp automation more accessible, useful and easy to operate.

<div align="center">

**MAKER-BOT • SMART • FAST • POWERFUL**

© 2026 Maker Tech

</div>
