import axios from 'axios';
import { sendInteractive } from '../../lib/sendInteractive.js';

export default {
  name: 'define',
  aliases: ['dictionary', 'meaning', 'dict'],
  description: 'Look up the meaning and pronunciation of an English word',
  run: async ({ client, m, text, prefix }) => {
    const word = String(text || '').trim().split(/\\s+/u)[0];
    if (!word || !/^[a-z'-]{1,60}$/iu.test(word)) return sendInteractive(client, m, `📖 *WORD DICTIONARY*\\nUsage: ${prefix}define resilience`);
    try {
      const { data } = await axios.get(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, { timeout: 9000 });
      const entry = data?.[0];
      if (!entry) throw new Error('No entry');
      const phonetic = entry.phonetic || entry.phonetics?.find(p => p.text)?.text || '';
      const meanings = (entry.meanings || []).slice(0, 3).map(item => {
        const defs = (item.definitions || []).slice(0, 2).map(d => `• ${d.definition}${d.example ? `\\n  Example: ${d.example}` : ''}`).join('\\n');
        return `* ${item.partOfSpeech || 'Meaning'}*\\n${defs}`;
      }).join('\\n\\n');
      return sendInteractive(client, m, `📖 *DICTIONARY: ${entry.word || word}* ${phonetic}\\n\\n${meanings || 'No definition available.'}`);
    } catch {
      return sendInteractive(client, m, `I couldn't find a definition for “${word}”. Try another spelling.`);
    }
  }
};