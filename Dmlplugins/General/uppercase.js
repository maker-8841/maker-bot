import { sendInteractive } from '../../lib/sendInteractive.js';

export default {
  name: 'uppercase',
  aliases: ['upper', 'capital'],
  description: 'Convert text to uppercase',
  run: async ({ client, m, text }) => {
    const value = String(text || '');
    if (!value.trim()) return sendInteractive(client, m, 'Usage: .uppercase maker bot');
    return sendInteractive(client, m, value.toLocaleUpperCase());
  }
};