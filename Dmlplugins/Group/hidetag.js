import middleware from '../../utils/botUtil/middleware.js';
import { resolveTargetJid } from '../../lib/lidResolver.js';

export default async (context) => {
    await middleware(context, async () => {
        const { client, m, participants: contextParticipants, groupMetadata, text } = context;

        if (!m.isGroup) {
            return client.sendMessage(m.chat, {
                text: 'Hidetag command works in groups only.'
            });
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
                    const digits = String(phone).replace(/\D/g, '');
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

            // Mention metadata triggers notifications without printing participant IDs.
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
            await client.sendMessage(m.chat, {
                text: 'Failed to mention group participants. Please try again.'
            });
        }
    });
};
