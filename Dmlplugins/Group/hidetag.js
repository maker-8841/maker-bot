import { resolveTargetJid } from '../../lib/lidResolver.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

export default async (context) => {
    const { client, m, groupMetadata, participants: contextParticipants, text } = context;

    if (!m.isGroup) {
        return sendInteractive(
            client,
            m,
            `│ Command meant for groups.\n╰───────────────\n> ©𝐏𝐨𝐰𝐞𝐫𝐞𝐝 𝐁𝐲 Maker Tech`
        );
    }

    await client.sendMessage(m.chat, {
        react: { text: '⌛', key: m.reactKey }
    });

    try {
        const participants = groupMetadata?.participants || contextParticipants || [];
        if (!participants.length) {
            throw new Error('Group participant list is empty');
        }

        const mentions = [...new Set(participants.map((participant) => {
            const phone = participant.pn || participant.phoneNumber || participant.phone_number;
            if (phone) {
                const digits = String(phone).replace(/\\D/g, '');
                if (digits.length >= 7 && digits.length <= 15) {
                    return `${digits}@s.whatsapp.net`;
                }
            }

            const jid = participant.jid || participant.id || participant.lid || '';
            return resolveTargetJid(jid, participants);
        }).filter((jid) => typeof jid === 'string' && jid.includes('@')) )];

        if (!mentions.length) {
            throw new Error('No valid group participants could be resolved');
        }

        // Mention metadata triggers notifications; participant IDs stay hidden from the body.
        const body = String(text || '').trim() || '\u200e';
        await client.sendMessage(m.chat, { text: body, mentions });

        await client.sendMessage(m.chat, {
            react: { text: '✅', key: m.reactKey }
        });
    } catch (error) {
        console.error('[HIDETAG] Failed:', error?.message || error);
        await client.sendMessage(m.chat, {
            react: { text: '❌', key: m.reactKey }
        });
        await sendInteractive(
            client,
            m,
            `│ Failed to mention group participants.\n╰───────────────\n> ©𝐏𝐨𝐰𝐞𝐫𝐞𝐝 𝐁𝐲 Maker Tech`
        );
    }
};
