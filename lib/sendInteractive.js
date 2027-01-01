import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getDeviceMode } from './deviceMode.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Official MAKER BOT image in repository root
const BOT_IMAGE = path.join(__dirname, '../maker-bot.jpg');

export async function sendInteractive(client, m, text) {
    // Keep legacy footer text from leaking into user-facing replies.
    text = String(text ?? '').replace(/©\s*Dml/gi, '© MAKER-TECH');
    try {
        const device = await getDeviceMode();

        if (device === 'ios') {
            return await client.sendMessage(m.chat, { text });
        }

        if (fs.existsSync(BOT_IMAGE)) {
            const image = fs.readFileSync(BOT_IMAGE);

            return await client.sendMessage(m.chat, {
                image: image,
                caption: text
            });
        }

        return await client.sendMessage(m.chat, {
            text: `🤖 MAKER BOT\n\n${text}`
        });

    } catch (error) {
        console.error('MAKER BOT sendInteractive error:', error);

        return await client.sendMessage(m.chat, {
            text: text
        });
    }
}
