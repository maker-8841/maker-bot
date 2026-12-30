import { sendInteractive } from '../../lib/sendInteractive.js';

export default {
  name: 'unbinary',
  aliases: ['frombinary', 'binary2text'],
  description: 'Convert binary bytes to text',
  run: async ({ client, m, text }) => {
    const value = String(text || '').trim();
    if (!value) return sendInteractive(client, m, 'Usage: .unbinary 01001000 01101001');
    const parts = value.split(/\s+/u);
    if (parts.some(part => !/^[01]{8}$/u.test(part))) return sendInteractive(client, m, 'Use binary bytes of exactly 8 bits, separated by spaces.');
    const output = Buffer.from(parts.map(part => parseInt(part, 2))).toString('utf8');
    return sendInteractive(client, m, `📝 *DECODED TEXT*\n\n${output}`);
  }
};