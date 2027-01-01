import middleware from '../../utils/botUtil/middleware.js';
import { resolveSenderJid } from '../../lib/lidResolver.js';

function phoneJid(value) {
    if (!value) return null;
    const raw = String(value).trim();
    if (raw.includes('@') && !/@(?:s\.whatsapp\.net|c\.us)$/i.test(raw)) return null;
    const digits = raw.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15) return null;
    return `${digits}@s.whatsapp.net`;
}

async function resolveMention(participant, client, chatJid) {
    const directPhone = phoneJid(
        participant?.pn ||
        participant?.phoneNumber ||
        participant?.phone_number ||
        participant?.number
    );
    if (directPhone) return directPhone;

    const rawJid = participant?.jid || participant?.id || participant?.lid || participant?.participant;
    if (!rawJid || typeof rawJid !== 'string') return null;

    // resolveSenderJid checks the saved LID mappings and Baileys' live LID map.
    // Passing no chat avoids repeatedly requesting group metadata for every LID.
    const resolved = await resolveSenderJid(rawJid, chatJid, client);
    if (typeof resolved !== 'string') return null;

    const domain = resolved.split('@')[1]?.toLowerCase();
    if (domain !== 's.whatsapp.net' && domain !== 'lid') return null;
    return resolved;
}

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
            const participants = (Array.isArray(groupMetadata?.participants) && groupMetadata.participants.length > 0)
                ? groupMetadata.participants
                : (Array.isArray(contextParticipants) ? contextParticipants : []);
            if (!participants.length) {
                throw new Error('Group participant list is empty');
            }

            const resolved = await Promise.all(
                participants.map(participant => resolveMention(participant, client, m.chat))
            );
            const mentions = [...new Set(resolved.filter(Boolean))];

            if (!mentions.length) {
                throw new Error('No valid group participants could be resolved');
            }

            // Mention metadata triggers notifications without displaying participant IDs.
            const body = String(text || '').trim() || '\u2063';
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
                text: 'Hidetag imeshindwa kutuma mentions. Jaribu tena baada ya kuhakikisha bot ina ruhusa za kutuma ujumbe kwenye kundi.'
            });
        }
    });
};
