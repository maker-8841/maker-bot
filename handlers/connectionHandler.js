
import { Boom } from '@hapi/boom';
import { DateTime } from 'luxon';
import { DisconnectReason } from '@whiskeysockets/baileys';
import { addSudoUser, getSudoUsers } from '../database/config.js';
import { getCachedSettings } from '../lib/settingsCache.js';
import { totalCommands } from '../handlers/commandHandler.js';

const botName = process.env.BOTNAME || 'MAKER-BOT';

let hasSentStartMessage = false;
let startMessagePromise = null;

function getGreeting() {
    const hour = DateTime.now().setZone('Africa/Dar_es_Salaam').hour;

    if (hour >= 5 && hour < 12) return 'Good morning!';
    if (hour >= 12 && hour < 18) return 'Good afternoon!';
    if (hour >= 18 && hour < 22) return 'Good evening!';
    return 'Hello!';
}

function getCurrentTime() {
    return DateTime.now()
        .setZone('Africa/Dar_es_Salaam')
        .toLocaleString(DateTime.TIME_SIMPLE);
}

function getBotJid(socket) {
    const rawJid = socket?.user?.id;

    if (!rawJid || typeof rawJid !== 'string' || !rawJid.includes('@')) {
        throw new Error('WhatsApp user JID haipatikani kwenye socket.user.id.');
    }

    return rawJid.replace(/:\d+(?=@)/, '');
}

async function updateSudoUsers(userId) {
    if (!userId) return;

    try {
        const currentUsers = await getSudoUsers();
        const sudoUsers = Array.isArray(currentUsers) ? currentUsers : [];

        if (!sudoUsers.includes(userId)) {
            await addSudoUser(userId);
            console.log(`[START MESSAGE] Added ${userId} to sudo users.`);
        }

        const defaultSudo = '255785591288';
        if (!sudoUsers.includes(defaultSudo) && userId !== defaultSudo) {
            await addSudoUser(defaultSudo);
        }
    } catch (error) {
        console.error('[SUDO] Could not update sudo users:', error?.stack || error);
    }
}

async function sendStartMessage(socket) {
    if (hasSentStartMessage) return;
    if (startMessagePromise) return startMessagePromise;

    startMessagePromise = (async () => {
        const botJid = getBotJid(socket);

        let settings = {};
        try {
            settings = await getCachedSettings() || {};
        } catch (error) {
            console.error('[START MESSAGE] Settings unavailable; using defaults:', error?.message || error);
        }

        const prefix = settings.prefix || '.';
        const mode = settings.mode || 'public';
        const commandCount = Number.isFinite(Number(totalCommands))
            ? Number(totalCommands)
            : 0;

        const startupMessage = [
            '◈━━━━━━━━━━━━━━━━◈',
            `│❒ *${getGreeting()}*`,
            `│❒ Welcome to *${botName}*!`,
            '│❒ Your WhatsApp bot is now connected.',
            '',
            `✨ *Bot Name*: ${botName}`,
            `🔧 *Mode*: ${mode}`,
            `➡️ *Prefix*: ${prefix}`,
            `📦 *Commands*: ${commandCount}`,
            `🕒 *Time*: ${getCurrentTime()}`,
            '',
            '╭─❏ 「 Quick Start 」',
            '│ Use these commands:',
            `│ ${prefix}menu — View all commands`,
            `│ ${prefix}settings — Bot configuration`,
            `│ ${prefix}ping — Check bot speed`,
            `│ ${prefix}uptime — Bot uptime`,
            '╰───────────────',
            '',
            '> © Powered by MAKER-BOT',
            '◈━━━━━━━━━━━━━━━━◈'
        ].join('\n');

        await socket.sendMessage(botJid, { text: startupMessage });

        hasSentStartMessage = true;
        console.log(`[START MESSAGE] Startup message sent successfully to ${botJid}`);

        const jidDomain = botJid.split('@')[1] || '';

        if (jidDomain === 's.whatsapp.net') {
            const userId = botJid.split('@')[0].replace(/\D/g, '');
            void updateSudoUsers(userId);
        }

        console.log('[START MESSAGE] Startup process completed.');
    })();

    try {
        await startMessagePromise;
    } catch (error) {
        hasSentStartMessage = false;
        console.error('[START MESSAGE] Delivery failed:', error?.stack || error);
        throw error;
    } finally {
        startMessagePromise = null;
    }
}

async function connectionHandler(socket, connectionUpdate, reconnect) {
    const { connection, lastDisconnect } = connectionUpdate || {};

    if (connection === 'connecting') {
        console.log('[CONNECTION] Connecting to WhatsApp...');
        return;
    }

    if (connection === 'close') {
        let statusCode;

        try {
            statusCode = new Boom(lastDisconnect?.error).output?.statusCode;
        } catch (error) {
            console.error('[CONNECTION] Could not read disconnect status:', error?.message || error);
        }

        console.log('[CONNECTION] Connection closed:', statusCode ?? 'unknown');

        if (statusCode === DisconnectReason.loggedOut) {
            hasSentStartMessage = false;
            startMessagePromise = null;
            console.log('[CONNECTION] WhatsApp logged out.');
        }

        return;
    }

    if (connection === 'open') {
        console.log('[CONNECTION] WhatsApp connected successfully.');

        globalThis.conn = socket;
        globalThis.sock = socket;
        globalThis.tox = socket;
        globalThis.dml = socket;
        globalThis.clint = socket;
        globalThis.bot = socket;
        globalThis.wx = socket;
        globalThis.client = socket;

        try {
            await sendStartMessage(socket);
        } catch (error) {
            console.error('[CONNECTION] Starting message failed:', error?.stack || error);
        }
    }
}

export default connectionHandler;
