import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getDeviceMode } from './deviceMode.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Picha ya MAKER BOT
const BOT_IMAGE = path.join(__dirname, '../dml.jpg');

export async function sendInteractive(client, m, text) {
    try {
        const device = await getDeviceMode();

        // iPhone / iOS
        if (device === 'ios') {
            return await client.sendMessage(m.chat, { text });
        }

        // Tuma picha ya BOT pamoja na reply
        if (fs.existsSync(BOT_IMAGE)) {
            const image = fs.readFileSync(BOT_IMAGE);

            return await client.sendMessage(m.chat, {
                image,
                caption: text
            });
        }

        // Picha isipokuwepo, tuma text kawaida
        return await client.sendMessage(m.chat, {
            text,
            title: 'Maker Bot',
            subtitle: 'MAKER BOT SYSTEM',
            footer: 'Powered by MAKER BOT'
        });

    } catch (error) {
        console.error('sendInteractive error:', error);

        return await client.sendMessage(m.chat, {
            text
        });
    }
}
