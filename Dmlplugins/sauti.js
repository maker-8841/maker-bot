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
                ptt: true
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

        await m.reply(
            'Samahani, imeshindikana kutengeneza sauti. Tafadhali jaribu tena.'
        );
    }
}
