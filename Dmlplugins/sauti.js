import { generateSpeech } from '../lib/elevenlabs.js';

const LANGUAGES = {
    en: 'English', sw: 'Swahili', fr: 'French', es: 'Spanish', de: 'German',
    pt: 'Portuguese', ar: 'Arabic', hi: 'Hindi', zh: 'Chinese', ja: 'Japanese',
    ko: 'Korean', ru: 'Russian', it: 'Italian', tr: 'Turkish', id: 'Indonesian'
};
const LANGUAGE_ALIASES = { english: 'en', swahili: 'sw', kiswahili: 'sw', french: 'fr', spanish: 'es', german: 'de', portuguese: 'pt', arabic: 'ar', hindi: 'hi', chinese: 'zh', japanese: 'ja', korean: 'ko', russian: 'ru', italian: 'it', turkish: 'tr', indonesian: 'id' };

export default async function ({ client, m, text, args }) {
    try {
        let input = String(text || args?.join(' ') || '').trim();
        if (/^(languages|langs|lugha)$/i.test(input)) {
            const list = Object.entries(LANGUAGES).map(([code, name]) => code + ' — ' + name).join('\n');
            return m.reply('🎙️ MAKER-BOT VOICE LANGUAGES\n\n' + list + '\n\nUsage: .sauti lang:<code> <text>\nExample (English): .sauti lang:en Hello, welcome to MAKER-BOT\nExample (Swahili): .sauti lang:sw Habari, karibu MAKER-BOT');
        }
        let languageCode = '';
        const match = input.match(/^lang(?:uage)?[:=]([a-z-]+)\s+/i);
        if (match) {
            const requested = match[1].toLowerCase();
            languageCode = LANGUAGES[requested] ? requested : (LANGUAGE_ALIASES[requested] || '');
            if (!languageCode) return m.reply('Unsupported voice language. Use .sauti languages to see available languages.');
            input = input.slice(match[0].length).trim();
        }
        if (!input) return m.reply('Usage: .sauti lang:en Your text\nTo view supported voice languages: .sauti languages');
        if (input.length > 3000) return m.reply('Your text is too long. Please keep it under 3000 characters.');
        await client.sendMessage(m.chat, { react: { text: '🎙️', key: m.reactKey || m.key } });
        const audio = await generateSpeech(input, { languageCode });
        await client.sendMessage(m.chat, { audio, mimetype: 'audio/mpeg', ptt: false }, { quoted: m });
        await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey || m.key } });
    } catch (error) {
        console.error('[ELEVENLABS]:', error);
        const reason = String(error?.message || error || 'Unknown error').slice(0, 700);
        await m.reply('Audio generation failed: ' + reason);
    }
}