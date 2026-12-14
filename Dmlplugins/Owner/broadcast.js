
import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';

export default async (context) => {
    await ownerMiddleware(context, async () => {
        const { client, m, text, pushname } = context;

        try {
            if (!text || !text.trim()) {
                return await client.sendMessage(m.chat, {
                    text: 'Tafadhali andika ujumbe wa broadcast.'
                });
            }

            if (!m.isGroup) {
                return await client.sendMessage(m.chat, {
                    text: 'Tumia command hii ndani ya group.'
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
                    `✅ *BROADCAST IMEKAMILIKA*\n\n` +
                    `Groups zilizopokea: ${sent}\n` +
                    `Zilizoshindwa: ${failed}\n` +
                    `Jumla: ${groupIds.length}`
            });

        } catch (error) {
            console.error('[BROADCAST ERROR]', error);

            await client.sendMessage(m.chat, {
                text: `❌ Broadcast imeshindwa: ${error.message}`
            });
        }
    });
};
