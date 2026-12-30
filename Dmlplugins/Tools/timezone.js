import { sendInteractive } from '../../lib/sendInteractive.js';

export default {
  name: 'timezone',
  aliases: ['worldtime', 'localtime', 'tz'],
  description: 'Show the current time in a named city or timezone',
  run: async ({ client, m, text, prefix }) => {
    const zone = String(text || 'Africa/Dar_es_Salaam').trim();
    try {
      const now = new Date();
      const formatted = new Intl.DateTimeFormat('en-GB', { timeZone: zone, dateStyle: 'full', timeStyle: 'long' }).format(now);
      return sendInteractive(client, m, `🌍 *WORLD CLOCK*\\n\\nTimezone: ${zone}\\nLocal time: *${formatted}*`);
    } catch {
      return sendInteractive(client, m, `Unknown timezone. Use an IANA timezone such as Africa/Dar_es_Salaam, Europe/London or Asia/Tokyo.\\nUsage: ${prefix}timezone Africa/Dar_es_Salaam`);
    }
  }
};