<div align="center"><img src="maker-bot-readme.jpg" width="100%" alt="MAKER-BOT Banner"><h2>『 MAKER-BOT 』</h2><img src="https://readme-typing-svg.herokuapp.com?font=Orbitron&weight=700&size=17&duration=2200&pause=700&color=39FF14&center=true&vCenter=true&width=430&height=28&lines=◈+SYSTEM+ONLINE+◈;◆+SYSTEM+STATUS%3A+ACTIVE+◆" /><img src="https://readme-typing-svg.herokuapp.com?font=Orbitron&weight=600&size=15&duration=2500&pause=800&color=00E5FF&center=true&vCenter=true&width=430&height=25&lines=WHATSAPP+AUTOMATION+BY+MAKER;SMART+•+FAST+•+POWERFUL" /><img src="https://readme-typing-svg.herokuapp.com?font=Orbitron&weight=600&size=15&duration=2500&pause=900&color=B68AFF&center=true&vCenter=true&width=430&height=25&lines=THE+FUTURE+IS+HERE;POWERED+BY+INNOVATION" /></div>---

🔹 Step 1: Generate Session ID

🔐 Pair your WhatsApp device using the server below.

<div align="center">
<a href="https://maker-pairing.onrender.com">
<img src="https://img.shields.io/badge/PAIR_DEVICE_SERVER-8A2BE2?style=for-the-badge&logo=whatsapp&logoColor=white" alt="Pair Device Server">
</a>
</div>---

🔹 Step 2: One-Click Deployment

🚀 Choose your deployment platform.

<div align="center"><a href="https://dashboard.heroku.com/new-app?template=https://github.com/maker-8841/maker-bot">
<img src="https://www.herokucdn.com/deploy/button.svg" alt="Deploy to Heroku">
</a><br><br>

<a href="https://github.com/maker-8841/maker-bot">
<img src="https://img.shields.io/badge/Deploy%20via%20Panel-0B0B45?style=for-the-badge&logo=github&logoColor=white" alt="Deploy via Panel">
</a></div>---

👤 Developer Information

Author: Maker

📍 Tanzania 🇹🇿

💻 Full-Stack • Bot Developer • Automation Engineer

<div align="center"><h3>⭐ Maker Dashboard</h3>© 2026 Maker Tech — All Rights Reserved

</div>


## Channel AutoPost command administrators

The LIPA SUPERVISOR VODACOM and MAKER-TECH AutoPost commands have separate administrator allowlists. The MAKER-BOT owner is always authorized. Add the same comma-separated phone-number list to both Heroku Config Vars if the same people administer both channels:

- `LIPA_CHANNEL_ADMINS`
- `MAKERTECH_CHANNEL_ADMINS`

Use international digits only, including the country code, for example `2557XXXXXXXX,2557YYYYYYYY`. Do not include spaces inside a phone number. The two variables are intentionally separate so each channel can later have its own administrators. These values must be configured in the running Heroku app's **Settings → Config Vars**; changing this README or `app.json` does not update an already deployed app's Config Vars.

Commands:

- LIPA: `.lipaautopost status/on/off/interval 360`
- MAKER-TECH: `.makertechautopost status/on/off/interval 240/development 120`

No WhatsApp Session/Auth files need to be changed or paired again.
