import { getSettings, updateSetting } from '../../database/config.js';
import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

const MODES = {
    all: ['on', 'all', 'everywhere', 'enable', 'enabled', 'activate', 'activated', 'true', '1', 'yes', 'start'],
    dm: ['dm', 'dms', 'private', 'pm', 'direct'],
    gc: ['gc', 'group', 'groups', 'groupchat'],
    off: ['off', 'disable', 'disabled', 'deactivate', 'deactivated', 'false', '0', 'no', 'stop']
};

const LABEL = { all: 'ALL', dm: 'DM ONLY', gc: 'GC ONLY', off: 'OFF' };
const DESC = {
    all: 'I will react to every message with a different emoji. 😈',
    dm: 'I will only react to DM messages with a different emoji. 😈',
    gc: 'I will only react to group messages with a different emoji. 😈',
    off: 'No more auto reactions.'
};

const modeOf = (value) => {
    const v = String(value || '').toLowerCase().trim();
    for (const [mode, words] of Object.entries(MODES)) {
        if (words.includes(v)) return mode;
    }
    return null;
};

const currentMode = (settings) => {
    const v = settings?.autoreact;
    if (v === true || v === 1) return 'all';
    if (typeof v === 'string') {
        const s = v.toLowerCase().trim();
        if (['true', '1', 'on', 'all', 'everywhere'].includes(s)) return 'all';
        if (['dm', 'dms', 'private', 'pm'].includes(s)) return 'dm';
        if (['gc', 'group', 'groups'].includes(s)) return 'gc';
    }
    return 'off';
};

const enabled = value => value === true || value === 'true' || value === 1;
const statusLine = mode => mode === 'off' ? 'OFF ❌' : `ON (${LABEL[mode]}) ✅`;

export default async (context) => {
    await ownerMiddleware(context, async () => {
        const { client, m, args, prefix } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});

        const fmt = (title, msg) =>
            `╭─❏ 「 ${title}」\n│ ${msg}\n╰───────────────\n> ©𝐏𝐨𝐰𝐞𝐫𝐞𝐝 𝐁𝐲 Maker Tech`;

        try {
            const settings = await getSettings();
            const first = String(args[0] || '').toLowerCase();
            const second = String(args[1] || '').toLowerCase();

            // Status reactions are independent from ordinary DM/group auto-reactions.
            // Existing .autolike and .reaction commands remain fully supported.
            if (first === 'status') {
                const current = enabled(settings?.autolike);
                if (!second) {
                    return await sendInteractive(client, m, fmt('STATUS AUTOREACT',
                        `Status Auto React: ${current ? 'ON ✅' : 'OFF ❌'}\n│ Emoji: ${settings?.autolikeemoji || 'random'}\n│\n│ Enable: ${prefix}autoreact status on\n│ Disable: ${prefix}autoreact status off\n│ Emoji: ${prefix}reaction ❤️`));
                }
                if (!['on', 'off', 'enable', 'disable', 'true', 'false', 'yes', 'no', '1', '0'].includes(second)) {
                    return await sendInteractive(client, m, fmt('STATUS AUTOREACT',
                        `Use: ${prefix}autoreact status on\n│ or: ${prefix}autoreact status off`));
                }
                const next = ['on', 'enable', 'true', 'yes', '1'].includes(second);
                if (current !== next) await updateSetting('autolike', next);
                await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
                return await sendInteractive(client, m, fmt('STATUS AUTOREACT',
                    `WhatsApp Status Auto React is now ${next ? 'ON ✅' : 'OFF ❌'}.\n│ Emoji: ${settings?.autolikeemoji || 'random'}`));
            }

            const mode = modeOf(args.join(' ').toLowerCase());
            if (mode) {
                if (currentMode(settings) === mode) {
                    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                    return await sendInteractive(client, m, fmt('AUTOREACT',
                        `Autoreact is already ${LABEL[mode]}.\n│\n│ Usage: ${prefix}autoreact on | dm | gc | off\n│ Status: ${prefix}autoreact status on | off`));
                }
                await updateSetting('autoreact', mode === 'off' ? false : mode);
                await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
                return await sendInteractive(client, m, fmt('AUTOREACT',
                    `Autoreact ${LABEL[mode]}! ${DESC[mode]}\n│\n│ Status reactions: ${prefix}autoreact status on | off`));
            }

            return await sendInteractive(client, m, fmt('AUTOREACT',
                `Message Auto React: ${statusLine(currentMode(settings))}\n│ Status Auto React: ${enabled(settings?.autolike) ? 'ON ✅' : 'OFF ❌'}\n│\n│ All messages: ${prefix}autoreact on\n│ DMs only: ${prefix}autoreact dm\n│ Groups only: ${prefix}autoreact gc\n│ Off: ${prefix}autoreact off\n│ Status on: ${prefix}autoreact status on\n│ Status off: ${prefix}autoreact status off`));
        } catch (error) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            console.error('[AUTOREACT COMMAND ERROR]', error);
            await sendInteractive(client, m, fmt('AUTOREACT', `Failed to update settings: ${error.message || 'Try again later.'}`));
        }
    });
};
