import { sendInteractive } from '../../lib/sendInteractive.js';

export default {
  name: 'reverse',
  aliases: ['rev', 'geuza'],
  description: 'Reverse supplied text',
  run: async ({ client, m, text }) => {
    const value = String(text || '');
    if (!value.trim()) return sendInteractive(client, m, 'Usage: .reverse MAKER BOT');
    return sendInteractive(client, m, `🔁 *REVERSED TEXT*\n\n${Array.from(value).reverse().join('')}`);
  }
};