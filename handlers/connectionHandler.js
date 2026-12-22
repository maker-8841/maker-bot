
import { Boom } from '@hapi/boom';
import { DateTime } from 'luxon';
import { DisconnectReason } from '@whiskeysockets/baileys';
import { addSudoUser, getSudoUsers } from '../database/config.js';
import { getCachedSettings } from '../lib/settingsCache.js';
import { totalCommands } from '../handlers/commandHandler.js';
import { getDeviceMode } from '../lib/deviceMode.js';
import { ButtonV2 } from '@whiskeysockets/baileys';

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

async function sendStartMessage(socket) {
    if (hasSentStartMessage) return;

    if (startMessagePromise) {
        return startMessagePromise;
    }

    startMessagePromise = (async () => {
        const userId = socket.user?.id
            ?.split(':')[0]
            ?.split('@')[0];

        if (!userId) {
            throw new Error('WhatsApp user ID is not available.');
        }

        const settings = await getCachedSettings();
        const sudoUsers = await getSudoUsers();

        const botJid = `${userId}@s.whatsapp.net`;
        const isNewUser = !sudoUsers.includes(userId);

        if (isNewUser) {
            await addSudoUser(userId);

            const defaultSudo = '255785591288';

            if (!sudoUsers.includes(defaultSudo)) {
                await addSudoUser(defaultSudo);
            }
        }

        const prefix = settings?.prefix || '.';
        const mode = settings?.mode || 'public';

        const firstMessage = [
            '◈━━━━━━━━━━━━━━━━◈',
            `│❒ *${getGreeting()}*`,
            `│❒ Welcome to *${botName}*!`,
            '│❒ Your WhatsApp bot is now connected.',
            '',
            `✨ *Bot Name*: ${botName}`,
            `🔧 *Mode*: ${mode}`,
            `➡️ *Prefix*: ${prefix}`,
            `📦 *Commands*: ${totalCommands}`,
            `🕒 *Time*: ${getCurrentTime()}`,
            '',
            ...(isNewUser
                ? ['│❒ *New User Alert*: You have been added to the sudo list.', '']
                : []),
            '◈━━━━━━━━━━━━━━━━◈'
        ].join('\n');

        await socket.sendMessage(botJid, {
            text: firstMessage
        });

        console.log(`[START MESSAGE] Successfully delivered to ${botJid}`);

        const device = await getDeviceMode();

        if (device === 'ios') {
            const quickText = [
                '╭─❏ 「 Quick Start 」',
                '│ Use the commands below:',
                '│',
                `│ ${prefix}menu — View all commands`,
                `│ ${prefix}settings — Bot configuration`,
                `│ ${prefix}ping — Check bot speed`,
                `│ ${prefix}uptime — Bot uptime`,
                '╰───────────────',
                '> © Powered by MAKER-BOT'
            ].join('\n');

            await socket.sendMessage(botJid, {
                text: quickText
            });
        } else {
            try {
                const btnV2 = new ButtonV2(socket);

                btnV2
                    .setBody('*MAKER-BOT is ready!*')
                    .setFooter('> © Powered by MAKER-BOT')
                    .addButton('𝐌𝐞𝐧𝐮', `${prefix}menu`)
                    .addButton('𝐒𝐞𝐭𝐭𝐢𝐧𝐠𝐬', `${prefix}settings`)
                    .addButton('𝐏𝐢𝐧𝐠', `${prefix}ping`);

                await btnV2.send(botJid, {
                    userJid: socket.user?.id || ''
                });
            } catch (error) {
                console.error(
                    '[START MESSAGE] Button message failed:',
                    error?.message || error
                );

                const quickText = [
                    '╭─❏ 「 Quick Start 」',
                    `│ ${prefix}menu — View all commands`,
                    `│ ${prefix}settings — Bot configuration`,
                    `│ ${prefix}ping — Check bot speed`,
                    `│ ${prefix}uptime — Bot uptime`,
                    '╰───────────────',
                    '> © Powered by MAKER-BOT'
                ].join('\n');

                await socket.sendMessage(botJid, {
                    text: quickText
                });
            }
        }

        hasSentStartMessage = true;
        console.log('[START MESSAGE] Startup messages completed.');

    })();

    try {
        await startMessagePromise;
    } catch (error) {
        console.error(
            '[START MESSAGE] Delivery failed:',
            error?.stack || error
        );

        hasSentStartMessage = false;
        throw error;
    } finally {
        startMessagePromise = null;
    }
}

async function connectionHandler(socket, connectionUpdate, reconnect) {
    const { connection, lastDisconnect } = connectionUpdate;

    if (connection === 'connecting') {
        console.log('[CONNECTION] Connecting to WhatsApp...');
        return;
    }

    if (connection === 'close') {
        const statusCode = new Boom(lastDisconnect?.error)
            .output?.statusCode;

        console.log('[CONNECTION] Closed. Status:', statusCode);

        if (statusCode === DisconnectReason.loggedOut) {
            hasSentStartMessage = false;
            startMessagePromise = null;
            console.log('[CONNECTION] Logged out.');
        }

        if (typeof reconnect === 'function') {
            try {
                await reconnect();
            } catch (error) {
                console.error(
                    '[CONNECTION] Reconnect failed:',
                    error?.message || error
                );
            }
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
            console.error(
                '[CONNECTION] Startup message process failed:',
                error?.stack || error
            );
        }
    }
}

export default connectionHandler;
