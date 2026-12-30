import { sendInteractive } from '../../lib/sendInteractive.js';

export default {
  name: 'date',
  aliases: ['today', 'kalenda'],
  description: 'Show today’s date in Tanzania',
  run: async ({ client, m }) => {
    const now = new Date();
    const date = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Dar_es_Salaam', dateStyle: 'full' }).format(now);
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Dar_es_Salaam', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
    return sendInteractive(client, m, `📅 *TODAY IN TANZANIA*\n\n${date}\nISO date: ${parts}\n\n> Powered by MAKER BOT`);
  }
};