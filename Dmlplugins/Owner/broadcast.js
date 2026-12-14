
import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

export default async (context) => {
    await ownerMiddleware(context, async () => {
        const { client, m, text, pushname } = context;

        try {
            await client.sendMessage(m.chat, {
                react: { text: '⌛', key: m.reactKey }
            });

            if (!text) {
                return sendInteractive(client, m,
                    '╭─❏ 「 BROADCAST 」\n│ Tafadhali andika ujumbe wa kutangaza.\n╰───────────────\n> © Maker Tech'
                );
            }

            if (!m.isGroup) {
                return sendInteractive(client, m,
                    '╭─❏ 「 BROADCAST 」\n│ Command hii itumike ndani ya group.\n╰───────────────\n> © Maker Tech'
                );
            }

            const message = `╭─❏ 「 BROADCAST 」\n│ Message: ${text}\n│\n│ Written by: ${pushname}\n╰───────────────\n> © Maker Tech`;

            await client.sendMessage(m.chat, {
                text: message
            });

            await client.sendMessage(m.chat, {
                react: { text: '✅', key: m.reactKey }
            });

        } catch (error) {
            console.error('[BROADCAST ERROR]', error);

            await sendInteractive(client, m,
                `❌ Broadcast imeshindwa.\nSababu: ${error.message}`
            );
        }
    });
};
