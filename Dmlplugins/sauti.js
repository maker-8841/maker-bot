import { generateSpeech } from '../lib/elevenlabs.js';

export default async function ({ client, m, text, args }) {
    try {
        const input = String(
            text || args?.join(' ') || ''
        ).trim();

        if (!input) {
            return m.reply(
                'Usage:\n.sauti Welcome to MAKER-BOT'
            );
        }

        if (input.length > 3000) {
            return m.reply('The text is too long. Please shorten it.');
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
            `Failed to generate audio: ${reason}\n\nMake sure Heroku Config Vars include ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID, then restart the app.`
        );
    }
}
