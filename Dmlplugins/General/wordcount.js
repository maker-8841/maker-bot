import { sendInteractive } from '../../lib/sendInteractive.js';

export default {
  name: 'wordcount',
  aliases: ['countwords', 'textcount'],
  description: 'Count words, characters and lines',
  run: async ({ client, m, text }) => {
    const value = String(text || '');
    if (!value.trim()) return sendInteractive(client, m, 'Usage: .wordcount Your text goes here');
    const words = value.trim().split(/\s+/u).length;
    const chars = Array.from(value).length;
    const noSpaces = Array.from(value.replace(/\s/gu, '')).length;
    const lines = value.split(/\r?\n/u).length;
    return sendInteractive(client, m, `📊 *TEXT STATISTICS*\n\nWords: ${words}\nCharacters: ${chars}\nWithout spaces: ${noSpaces}\nLines: ${lines}`);
  }
};