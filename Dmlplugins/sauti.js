import { generateSpeech } from '../lib/elevenlabs.js';
import { bilingual } from '../lib/language.js';

export default async function ({ client, m, text, args }) {
    try {
        const input = String(text || args?.join(' ') || '').trim();
        if (!input) return m.reply(bilingual('Matumizi: .sauti Karibu MAKER-BOT', 'Usage: .sauti Welcome to MAKER-BOT'));
        if (input.length > 3000) return m.reply(bilingual('Maandishi ni marefu sana. Punguza kisha ujaribu tena.', 'The text is too long. Please shorten it and try again.'));
        await client.sendMessage(m.chat, { react: { text: '🎙️', key: m.key } });
        const audio = await generateSpeech(input);
        await client.sendMessage(m.chat, { audio, mimetype: 'audio/mpeg', ptt: false }, { quoted: m });
        await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
    } catch (error) {
        console.error('[ELEVENLABS]:', error);
        const reason = String(error?.message || error || 'Unknown error').slice(0, 700);
        await m.reply(bilingual('Imeshindikana kutengeneza sauti', 'Failed to generate audio') + ': ' + reason);
    }
}
