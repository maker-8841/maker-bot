import { sendInteractive } from '../../lib/sendInteractive.js';

export default {
  name: 'base64',
  aliases: ['b64', 'encode64'],
  description: 'Encode text as Base64',
  run: async ({ client, m, text }) => {
    const value = String(text || '');
    if (!value) return sendInteractive(client, m, 'Usage: .base64 text to encode');
    return sendInteractive(client, m, `🔐 *BASE64 ENCODED*\n\n${Buffer.from(value, 'utf8').toString('base64')}`);
  }
};