import { sendInteractive } from '../../lib/sendInteractive.js';

export default {
  name: 'lowercase',
  aliases: ['lower', 'smallletters'],
  description: 'Convert text to lowercase',
  run: async ({ client, m, text }) => {
    const value = String(text || '');
    if (!value.trim()) return sendInteractive(client, m, 'Usage: .lowercase MAKER BOT');
    return sendInteractive(client, m, value.toLocaleLowerCase());
  }
};