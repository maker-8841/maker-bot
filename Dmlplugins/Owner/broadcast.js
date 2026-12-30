
import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { getNotifyUsers } from '../../database/config.js';

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export default async (context) => {
    await ownerMiddleware(context, async () => {
        const { client, m, text, pushname, command } = context;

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
                const users = await getNotifyUsers();
                const botNumber = String(client?.user?.id || '').split('@')[0].split(':')[0].replace(/\D/g, '');
                const recipients = [...new Set(users)].filter(number =>
                    number && number !== botNumber && number.length >= 7 && number.length <= 15
                );

                if (!recipients.length) {
                    return await client.sendMessage(m.chat, {
                        text: 'Bado hakuna watumiaji waliosajiliwa. Watumiaji wataongezwa wanapotumia commands za MAKER-BOT.'
                    });
                }

                await client.sendMessage(m.chat, {
                    text: `⏳ Ninatuma taarifa binafsi kwa watumiaji ${recipients.length} wa MAKER-BOT...`
                });

                let sent = 0;
                let failed = 0;
                const announcement = `📢 *TAARIFA RASMI — MAKER-BOT*\n\n${text.trim()}\n\n🤖 MAKER-BOT | MAKER TECH`;
                for (const number of recipients) {
                    try {
                        await client.sendMessage(`${number}@s.whatsapp.net`, { text: announcement });
                        sent++;
                    } catch (error) {
                        failed++;
                        console.error(`[NOTIFY FAILED] ${number}:`, error?.message || error);
                    }
                    await sleep(900);
                }

                return await client.sendMessage(m.chat, {
                    text: `✅ *NOTIFY IMEKAMILIKA*\n\nUjumbe umefika: ${sent}\nImeshindikana: ${failed}\nJumla ya walengwa: ${recipients.length}`
                });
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

            const announcement =
                `📢 *MAKER BOT BROADCAST*\n\n` +
                `${text.trim()}\n\n` +
                `— ${pushname || 'MAKER BOT'}`;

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
