import { sendInteractive } from '../../lib/sendInteractive.js';

export default {
  name: 'binary',
  aliases: ['tobinary', 'text2binary'],
  description: 'Convert text to binary',
  run: async ({ client, m, text }) => {
    const value = String(text || '');
    if (!value) return sendInteractive(client, m, 'Usage: .binary MAKER BOT');
    const output = Array.from(Buffer.from(value, 'utf8')).map(byte => byte.toString(2).padStart(8, '0')).join(' ');
    return sendInteractive(client, m, `💻 *BINARY OUTPUT*\n\n${output}`);
  }
};