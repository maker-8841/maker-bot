import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('[MAKER-BOT] Starting Baileys patch...');

const baileysPath = path.join(
    __dirname,
    'node_modules',
    '@whiskeysockets',
    'baileys',
    'lib'
);

// Hakikisha Baileys ipo
if (!fs.existsSync(baileysPath)) {
    console.log('[MAKER-BOT] Baileys folder not found. Skipping patch.');
    process.exit(0);
}

// ========================================
// PATCH 1: EVENT BUFFER
// ========================================

const eventBufferPath = path.join(
    baileysPath,
    'Utils',
    'event-buffer.js'
);

if (fs.existsSync(eventBufferPath)) {
    try {
        let eventBuffer = fs.readFileSync(eventBufferPath, 'utf8');

        const oldFunction =
            "const stringifyMessageKey = (key) => `${key.remoteJid},${key.id},${key.fromMe ? '1' : '0'}`;";

        const newFunction =
            "const stringifyMessageKey = (key) => key ? `${key.remoteJid},${key.id},${key.fromMe ? '1' : '0'}` : `null,${Date.now()}-${Math.random().toString(36).slice(2)},0`;";

        if (eventBuffer.includes(oldFunction)) {
            eventBuffer = eventBuffer.replace(
                oldFunction,
                newFunction
            );

            fs.writeFileSync(
                eventBufferPath,
                eventBuffer,
                'utf8'
            );

            console.log('[MAKER-BOT] Event buffer patch applied.');
        } else if (
            eventBuffer.includes(
                'const stringifyMessageKey = (key) => key ?'
            )
        ) {
            console.log('[MAKER-BOT] Event buffer already patched.');
        } else {
            console.log('[MAKER-BOT] Event buffer pattern not found. Skipping.');
        }
    } catch (error) {
        console.error(
            '[MAKER-BOT] Event buffer patch error:',
            error.stack || error
        );
        process.exitCode = 1;
    }
} else {
    console.log('[MAKER-BOT] event-buffer.js not found. Skipping.');
}

// ========================================
// PATCH 2: MESSAGES RECV
// ========================================

// Hatufuti declaration ya placeholderResendCache
// bila kuthibitisha muundo wa Baileys iliyosakinishwa.

const messagesRecvPath = path.join(
    baileysPath,
    'Socket',
    'messages-recv.js'
);

if (fs.existsSync(messagesRecvPath)) {
    console.log(
        '[MAKER-BOT] messages-recv.js found. Original code preserved.'
    );
} else {
    console.log(
        '[MAKER-BOT] messages-recv.js not found. Skipping.'
    );
}

console.log('[MAKER-BOT] Baileys patch process completed.');
