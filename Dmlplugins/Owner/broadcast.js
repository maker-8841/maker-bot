
import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { getNotifyUsers } from '../../database/config.js';

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

let pendingNotifyDraft = null;

export default async (context) => {
    await ownerMiddleware(context, async () => {
        const { client, m, text, pushname, command } = context;

        // Broadcast commands are accepted only when sent by this deployment's own WhatsApp account.
        // Shared developer/owner numbers must never trigger broadcasts from other bot deployments
        // that happen to receive the same group message.
        if (context.itsMe !== true) {
            return await client.sendMessage(m.chat, {
                text: "⛔ Broadcast imezuiwa: tuma amri hii kutoka namba ya WhatsApp iliyounganishwa na MAKER-BOT hii."
            });
        }

        try {
            if (!text || !text.trim()) {
                return await client.sendMessage(m.chat, {
                    text: ['notify', 'notifyall'].includes(String(command || '').toLowerCase())
                      ? 'Tumia: .notify ujumbe wako'
                      : 'Please enter a broadcast message.'
                });
            }

            // .notify and the legacy .notifyall alias deliver privately to active MAKER-BOT users.
            // The regular .broadcast/.bc/.announce behavior remains group-only.
            if (['notify', 'notifyall'].includes(String(command || '').toLowerCase())) {
                const action = String(text || '').trim();
                if (/^cancel$/i.test(action)) {
                    pendingNotifyDraft = null;
                    return await client.sendMessage(m.chat, { text: 'Notify draft imefutwa. Hakuna ujumbe uliotumwa.' });
                }
                if (/^confirm$/i.test(action)) {
                    const draft = pendingNotifyDraft;
                    if (draft && (draft.creator !== m.sender || draft.chat !== m.chat)) {
                        return await client.sendMessage(m.chat, { text: 'Notify hii imeandaliwa kwenye chat nyingine au na owner mwingine. Tengeneza preview yako mwenyewe.' });
                    }
                    if (!draft || Date.now() - draft.createdAt > 15 * 60 * 1000) {
                        pendingNotifyDraft = null;
                        return await client.sendMessage(m.chat, { text: 'Hakuna Notify draft hai. Andika .notify ujumbe wako kuandaa preview mpya.' });
                    }
                    pendingNotifyDraft = null;
                    let sent = 0, failed = 0;
                    for (const number of draft.recipients) {
                        try { await client.sendMessage(number + '@s.whatsapp.net', { text: draft.announcement }); sent++; }
                        catch (error) { failed++; console.error('[NOTIFY FAILED] ' + number + ':', error?.message || error); }
                        await sleep(900);
                    }
                    return await client.sendMessage(m.chat, { text: 'NOTIFY IMEKAMILIKA\nUjumbe umefika: ' + sent + '\nImeshindikana: ' + failed + '\nWalengwa waliothibitishwa: ' + draft.recipients.length });
                }
                const message = action.replace(/^preview\s+/i, '').trim();
                if (!message) return await client.sendMessage(m.chat, { text: 'Matumizi salama:\n.notify Ujumbe wako — tengeneza preview tu, haitumi\n.notify confirm — tuma baada ya kukagua preview\n.notify cancel — futa draft bila kutuma' });
                const users = await getNotifyUsers();
                const botNumber = String(client?.user?.id || '').split('@')[0].split(':')[0].replace(/\D/g, '');
                const recipients = [...new Set((users || []).map(value => String(value || '').replace(/\D/g, '')))].filter(number => number && number !== botNumber && number.length >= 7 && number.length <= 15);
                if (!recipients.length) return await client.sendMessage(m.chat, { text: 'Bado hakuna watumiaji waliosajiliwa. Hakuna ujumbe uliotumwa.' });
                const announcement = '📢 *TAARIFA RASMI — MAKER-BOT*\n\n' + message + '\n\n🤖 MAKER-BOT | MAKER TECH';
                pendingNotifyDraft = { announcement, recipients, createdAt: Date.now(), creator: m.sender, chat: m.chat };
                const masked = recipients.slice(0, 5).map(number => number.slice(0, 3) + '••••' + number.slice(-2)).join(', ');
                return await client.sendMessage(m.chat, { text: '🔎 *NOTIFY PREVIEW — HAKUNA UJUMBE ULIOWAFIKIA USERS*\n\nWalengwa: ' + recipients.length + ' inbox za WhatsApp (DM pekee)\nNamba za mfano: ' + masked + (recipients.length > 5 ? ', ...' : '') + '\n\n*Ujumbe:*\n' + announcement + '\n\nDraft itaisha baada ya dakika 15.\nKutuma: *.notify confirm*\nKufuta: *.notify cancel*' });
            }
            if (!m.isGroup) {
                return await client.sendMessage(m.chat, {
                    text: 'Use this command in a group.'
                });
            }

            await client.sendMessage(m.chat, {
                text: '⏳ Sending broadcast message...'
            });

            const allGroups = await client.groupFetchAllParticipating();
            const groupIds = Object.keys(allGroups).filter(
                id => id.endsWith('@g.us')
            );

            const announcement = text.trim();

            let sent = 0;
            let failed = 0;

            for (const groupId of groupIds) {
                try {
                    await client.sendMessage(groupId, {
                        text: announcement
                    });
                    sent++;
                } catch (error) {
                    failed++;
                    console.error(
                        `[BROADCAST FAILED] ${groupId}:`,
                        error.message
                    );
                }
            }

            await client.sendMessage(m.chat, {
                text:
                    `✅ *BROADCAST COMPLETED*\n\n` +
                    `Groups reached: ${sent}\n` +
                    `Failed: ${failed}\n` +
                    `Total groups: ${groupIds.length}`
            });

        } catch (error) {
            console.error('[BROADCAST ERROR]', error);

            await client.sendMessage(m.chat, {
                text: `❌ Broadcast failed: ${error.message}`
            });
        }
    });
};
