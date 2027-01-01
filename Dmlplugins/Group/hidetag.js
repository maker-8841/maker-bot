import middleware from '../../utils/botUtil/middleware.js';
import { resolveSenderJid } from '../../lib/lidResolver.js';

function toPhoneJid(value) {
    if (!value) return null;
    const digits = String(value).replace(/\D/g, '');
    return digits.length >= 7 && digits.length <= 15
        ? `${digits}@s.whatsapp.net`
        : null;
}

async function participantJid(participant, client, chatJid) {
    const direct = toPhoneJid(
        participant?.pn ||
        participant?.phoneNumber ||
        participant?.phone_number ||
        participant?.number
    );
    if (direct) return direct;

    const raw = participant?.jid || participant?.id || participant?.lid || participant?.participant;
    if (typeof raw !== 'string' || !raw.includes('@')) return null;

    try {
        const resolved = await resolveSenderJid(raw, chatJid, client);
        // WhatsApp PN JIDs are the most interoperable mention target.
        if (typeof resolved === 'string' && resolved.endsWith('@s.whatsapp.net')) {
            return resolved;
        }
        // Keep an LID only when the fork's resolver explicitly returned it.
        if (typeof resolved === 'string' && resolved.endsWith('@lid')) {
            return resolved;
        }
    } catch (error) {
        console.warn('[HIDETAG] Participant resolution failed:', error?.message || error);
    }
    return null;
}

export default async (context) => {
    await middleware(context, async () => {
        const { client, m, participants: contextParticipants, groupMetadata, text } = context;

        if (!m.isGroup) {
            return client.sendMessage(m.chat, { text: 'Hidetag command works in groups only.' });
        }

        await client.sendMessage(m.chat, {
            react: { text: '⌛', key: m.reactKey }
        });

        try {
            const participants = groupMetadata?.participants || contextParticipants || [];
            if (!participants.length) throw new Error('Group participant list is empty');

            const resolved = await Promise.all(
                participants.map(item => participantJid(item, client, m.chat))
            );
            const mentions = [...new Set(resolved.filter(Boolean))];

            if (!mentions.length) {
                throw new Error('No participant JIDs could be resolved for hidden mentions');
            }

            // Explicit contextInfo keeps mention metadata in the WhatsApp message,
            // while the invisible fallback body prevents IDs/names from appearing.
            const body = String(text || '').trim() || '\u2063';
            await client.sendMessage(m.chat, {
                text: body,
                contextInfo: { mentionedJid: mentions }
            });

            console.log(`[HIDETAG] Mention metadata sent for ${mentions.length}/${participants.length} participants.`);
            await client.sendMessage(m.chat, {
                react: { text: '✅', key: m.reactKey }
            });
        } catch (error) {
            console.error('[HIDETAG] Failed:', error?.message || error);
            await client.sendMessage(m.chat, {
                react: { text: '❌', key: m.reactKey }
            });
            await client.sendMessage(m.chat, {
                text: 'Hidetag imeshindwa kutuma mentions. Angalia logs za [HIDETAG] kwa idadi ya washiriki waliotatuliwa.'
            });
        }
    });
};
