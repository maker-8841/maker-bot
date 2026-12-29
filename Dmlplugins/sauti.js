import { generateSpeech } from '../lib/elevenlabs.js';

export default async function ({ client, m, text, args }) {
    try {
        const input = String(
            text || args?.join(' ') || ''
        ).trim();

        if (!input) {
            return m.reply(
                'Tumia command hivi:\n.sauti Habari karibu MAKER-BOT'
            );
        }

        if (input.length > 3000) {
            return m.reply('Maandishi ni marefu sana. Tafadhali punguza.');
        }

        await client.sendMessage(m.chat, {
            react: {
                text: '🎙️',
                key: m.key
            }
        });

        const audio = await generateSpeech(input);

        await client.sendMessage(
            m.chat,
            {
                audio,
                mimetype: 'audio/mpeg',
                ptt: false
            },
            {
                quoted: m
            }
        );

        await client.sendMessage(m.chat, {
            react: {
                text: '✅',
                key: m.key
            }
        });

    } catch (error) {
        console.error('[ELEVENLABS]:', error);

        const reason = String(error?.message || error || 'Unknown error').slice(0, 240);
        await m.reply(
            `Imeshindikana kutengeneza sauti: ${reason}\n\nHakikisha Heroku Config Vars zina ELEVENLABS_API_KEY na ELEVENLABS_VOICE_ID, kisha restart app.`
        );
    }
}
