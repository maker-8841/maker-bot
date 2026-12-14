
import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

const sleep = (ms) =>
    new Promise(resolve => setTimeout(resolve, ms));

export default async (context) => {
    await ownerMiddleware(context, async () => {
        const { client, m, text, pushname } = context;

        try {
            await client.sendMessage(m.chat, {
                react: { text: '⌛', key: m.key }
            }).catch(() => {});

            if (!text?.trim()) {
                return sendInteractive(
                    client,
                    m,
                    '❌ Provide a broadcast message!'
                );
            }

            if (!m.isGroup) {
                return sendInteractive(
                    client,
                    m,
                    '❌ This command is meant for groups.'
                );
            }

            await sendInteractive(
                client,
                m,
                '╭─❏ 「 BROADCAST 」\n' +
                '│ Preparing broadcast...\n' +
                '╰───────────────\n' +
                '> © Powered by Maker Tech'
            );

            const groupData =
                await client.groupFetchAllParticipating();

            const groups = Object.keys(groupData)
                .filter(id => id.endsWith('@g.us'));

            if (!groups.length) {
                return sendInteractive(
                    client,
                    m,
                    '❌ No groups found.'
                );
            }

            let sent = 0;
            let failed = 0;

            const message =
                `╭─❏ 「 MAKER BOT BROADCAST 」\n` +
                `│\n` +
                `│ ${text.trim()}\n` +
                `│\n` +
                `│ Written by: ${pushname || 'Owner'}\n` +
                `╰───────────────\n` +
                `> © Powered by Maker Tech`;

            for (const groupId of groups) {
                try {
                    await client.sendMessage(groupId, {
                        text: message
                    });

                    sent++;
                } catch (error) {
                    failed++;
                    console.error(
                        `[BROADCAST ERROR] ${groupId}:`,
                        error?.message || error
                    );
                }

                await sleep(1200);
            }

            await sendInteractive(
                client,
                m,
                `╭─❏ 「 BROADCAST REPORT 」\n` +
                `│ Total Groups: ${groups.length}\n` +
                `│ Successfully Sent: ${sent}\n` +
                `│ Failed: ${failed}\n` +
                `│ Status: ${failed === 0 ? 'SUCCESS ✅' : 'COMPLETED WITH ERRORS ⚠️'}\n` +
                `╰───────────────\n` +
                `> © Powered by Maker Tech`
            );

        } catch (error) {
            console.error('[BROADCAST FATAL ERROR]', error);

            await sendInteractive(
                client,
                m,
                `❌ BROADCAST ERROR\n${error?.message || 'Unknown error'}`
            ).catch(() => {});
        }
    });
};
