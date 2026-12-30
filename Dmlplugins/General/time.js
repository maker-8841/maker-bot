import { sendInteractive } from '../../lib/sendInteractive.js';

export default {
  name: 'time',
  aliases: ['clock', 'saa'],
  description: 'Show the current time in East Africa',
  run: async ({ client, m }) => {
    const now = new Date();
    const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Dar_es_Salaam', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(now);
    const date = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Dar_es_Salaam', dateStyle: 'full' }).format(now);
    return sendInteractive(client, m, `🕒 *MAKER BOT CLOCK*\n\n🇹🇿 Tanzania: ${time}\n📅 ${date}\n\n> Powered by MAKER BOT`);
  }
};