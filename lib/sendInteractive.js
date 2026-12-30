import { getBotBrandImage } from './botBranding.js';

export async function sendInteractive(client, m, text) {
    try {
        const image = await getBotBrandImage();
        if (image?.length) {
            return await client.sendMessage(m.chat, {
                image,
                caption: text
            });
        }

        return await client.sendMessage(m.chat, {
            text: `🤖 MAKER-BOT\n\n${text}`
        });
    } catch (error) {
        console.error('MAKER-BOT sendInteractive error:', error);
        return await client.sendMessage(m.chat, { text });
    }
}
