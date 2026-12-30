import { sendInteractive } from '../../lib/sendInteractive.js';

export default {
  name: 'unbase64',
  aliases: ['decode64', 'frombase64'],
  description: 'Decode Base64 text',
  run: async ({ client, m, text }) => {
    const value = String(text || '').trim();
    if (!value) return sendInteractive(client, m, 'Usage: .unbase64 BASE64_STRING');
    if (!/^[A-Za-z0-9+/]*={0,2}$/u.test(value) || value.length % 4 === 1) return sendInteractive(client, m, 'Invalid Base64 input.');
    const decoded = Buffer.from(value, 'base64');
    if (decoded.toString('base64').replace(/=+$/u, '') !== value.replace(/=+$/u, '')) return sendInteractive(client, m, 'Invalid Base64 input.');
    return sendInteractive(client, m, `🔓 *DECODED TEXT*\n\n${decoded.toString('utf8')}`);
  }
};