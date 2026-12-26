import { Boom } from '@hapi/boom';
import { DateTime } from 'luxon';
import { DisconnectReason, ButtonV2 } from '@whiskeysockets/baileys';
import { addSudoUser, getSudoUsers } from '../database/config.js';
import { getCachedSettings } from '../lib/settingsCache.js';
import { totalCommands } from '../handlers/commandHandler.js';
import { getDeviceMode } from '../lib/deviceMode.js';

const botName = process.env.BOTNAME || 'MAKER-BOT';

let hasSentStartMessage = false;
let startMessagePromise = null;

function getGreeting() {
    const hour = DateTime.now().setZone('Africa/Dar_es_Salaam').hour;

    if (hour >= 5 && hour < 12) return 'Good morning!';
    if (hour >= 12 && hour < 16) return 'Good afternoon!';
    if (hour >= 16 && hour < 19) return 'Good evening!';
    if (hour >= 19 && hour < 23) return 'Good night!';

    return 'Hello!';
}

function getCurrentTime() {
    return DateTime.now()
        .setZone('Africa/Dar_es_Salaam')
        .toLocaleString(DateTime.TIME_SIMPLE);
}

function getBotJid(socket) {
    const rawId = socket?.user?.id;

    if (!rawId) {
        throw new Error('WhatsApp user ID haipatikani.');
    }

    // Ondoa device suffix lakini hifadhi domain halisi ya WhatsApp.
    return rawId.replace(/:\d+@/, '@');
}

async function sendStartMessage(socket) {
    if (hasSentStartMessage) return;

    if (startMessagePromise) {
        return startMessagePromise;
    }

    startMessagePromise = (async () => {
        if (!socket?.user?.id) {
            throw new Error('WhatsApp haijatoa user ID.');
        }

        const botJid = getBotJid(socket);
        const userId = botJid.split('@')[0];

        let settings = {};

        // Settings zisizuie kutumwa kwa ujumbe wa mwanzo.
        try {
            settings = await getCachedSettings() || {};
        } catch (error) {
            console.error('[START MESSAGE] Settings error:', error?.message || error);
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
            '◈━━━━━━━━━━━━━━━━◈'
        ].join('\n');

        // Ujumbe mkuu unatakiwa utumwe kwanza.
        const result = await socket.sendMessage(botJid, {
            text: firstMessage
        });

        if (!result?.key?.id) {
            throw new Error('WhatsApp haijathibitisha kutumwa kwa Starting Message.');
        }

        hasSentStartMessage = true;

        console.log(`[START MESSAGE] Successfully sent to ${botJid}`);

        // Sudo registration ifanyike baada ya ujumbe mkuu.
        try {
            const sudoUsers = await getSudoUsers();
            const normalizedSudo = (sudoUsers || []).map(
                item => String(item).replace(/[^0-9]/g, '')
            );

            if (!normalizedSudo.includes(userId)) {
                await addSudoUser(userId);
                console.log('[START MESSAGE] Bot owner added to sudo list.');
            }

            const defaultSudo = '255757518841';

            if (!normalizedSudo.includes(defaultSudo)) {
                await addSudoUser(defaultSudo);
            }
        } catch (error) {
            console.error('[START MESSAGE] Sudo registration error:', error?.message || error);
        }

        // Quick-start message.
        try {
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
                        userJid: socket.user.id
                    });

                } catch (buttonError) {
                    console.error(
                        '[START MESSAGE] Button failed:',
                        buttonError?.message || buttonError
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

            console.log('[START MESSAGE] Quick-start completed.');

        } catch (error) {
            console.error(
                '[START MESSAGE] Quick-start error:',
                error?.stack || error
            );
        }

    })();

    try {
        await startMessagePromise;

    } catch (error) {
        hasSentStartMessage = false;

        console.error(
            '[START MESSAGE] Delivery failed:',
            error?.stack || error
        );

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

        console.log('[CONNECTION] Connection closed:', statusCode);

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
            console.error(
                '[CONNECTION] Starting message failed:',
                error?.stack || error
            );
        }
    }
}

export default connectionHandler;
