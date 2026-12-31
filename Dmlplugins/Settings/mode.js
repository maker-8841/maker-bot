import { getSettings, updateSetting } from '../../database/config.js';
import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { getDeviceMode } from '../../lib/deviceMode.js';
import { ButtonV2 } from '@whiskeysockets/baileys';

const MODES = {
    public:  { emoji: '🌐', label: 'PUBLIC',  desc: 'Everyone can use commands, anywhere.' },
    private: { emoji: '🔒', label: 'PRIVATE', desc: 'Only the bot owner can use commands.' },
    sudo:    { emoji: '🛡️', label: 'SUDO', desc: 'Only the bot owner and approved sudo users can use commands.' },
    group:   { emoji: '👥', label: 'GROUP',   desc: 'Commands work in groups only. DMs ignored.' },
    inbox:   { emoji: '📩', label: 'INBOX',   desc: 'Commands work in DMs only. Groups ignored.' } };

const CRANKY = {
    public:  "Fine. Everyone gets access. Don't complain when they break everything.",
    private: "Private mode. Only the bot owner can use commands.",
    sudo:    "Sudo mode. Only the bot owner and approved sudo users can use commands.",
    group:   "Group mode. DMs are off. If you want something, say it in a group like everyone else.",
    inbox:   "Inbox mode. Groups ignored. Slide into my DMs and we can talk." };

export default {
    name: 'mode',
    aliases: ['botmode', 'setmode', 'changemode', 'switchmode'],
    description: 'Control who can use the bot and where',
    run: async (context) => {
        await ownerMiddleware(context, async () => {
            const { client, m, args, prefix } = context;
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

            const fmt = (title, lines) => {
                const body = (Array.isArray(lines) ? lines : [lines]).map(l => `│ ${l}`).join('\n');
                return `╭─❏ 「 ${title}」\n│\n${body}\n╰───────────────\n> ©𝐏𝐨𝐰𝐞𝐫𝐞𝐝 𝐁𝐲 Maker Tech`;
            };

            const sendModeButtons = async (currentMode) => {
                const bodyText = `Current: ${MODES[currentMode]?.emoji || '🌐'} ${(currentMode || 'public').toUpperCase()} — tap to switch`;
                const device = await getDeviceMode();

                if (device === 'ios') {
                    return await client.sendMessage(m.chat, {
                        text: fmt('BOT MODE', [
                            `Active: ${MODES[currentMode]?.emoji || '🌐'} ${(currentMode || 'public').toUpperCase()}`,
                            ``,
                            `PUBLIC  — Everyone can use commands everywhere`,
                            `PRIVATE — Only the bot owner can use commands`,
                            `SUDO    — Owner and approved sudo users only`,
                            `GROUP   — Groups only, DMs ignored`,
                            `INBOX   — DMs only, groups ignored`,
                            ``,
                            `Use: *${prefix}mode public/private/sudo/group/inbox*`
                        ])
                    });
                }

                try {
                    const btnV2 = new ButtonV2(client);
                    btnV2.setBody(bodyText)
                        .setFooter('> ©𝐏𝐨𝐰𝐞𝐫𝐞𝐝 𝐁𝐲 Maker Tech')
                        .addButton('🌐 PUBLIC', `${prefix}mode public`)
                        .addButton('🔒 PRIVATE', `${prefix}mode private`)
                        .addButton('🛡️ SUDO', `${prefix}mode sudo`)
                        .addButton('👥 GROUP', `${prefix}mode group`);
                    await btnV2.send(m.chat, { userJid: client.user?.id || '' });
                } catch {
                    await client.sendMessage(m.chat, {
                        text: fmt('BOT MODE', [
                            `Active: ${MODES[currentMode]?.emoji || '🌐'} ${(currentMode || 'public').toUpperCase()}`,
                            `Use: *${prefix}mode public/private/group/inbox*`
                        ])
                    });
                }
            };

            try {
                const settings = await getSettings();
                const current = (settings.mode || 'public').toLowerCase();
                const input = (args[0] || '').toLowerCase();

                if (MODES[input]) {
                    if (current === input) {
                        await client.sendMessage(m.chat, {
                            text: fmt('BOT MODE', [
                                `✅ Mode is already active: ${MODES[input].emoji} ${MODES[input].label}`,
                                `No change was needed. Current mode is saved.`,
                                MODES[input].desc
                            ])
                        });
                        await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
                        return;
                    }

                    await updateSetting('mode', input);
                    const savedSettings = await getSettings();
                    const savedMode = String(savedSettings?.mode || '').toLowerCase();
                    if (savedMode !== input) {
                        throw new Error(`Mode save verification failed (expected ${input}, got ${savedMode || 'empty'})`);
                    }

                    await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
                    await client.sendMessage(m.chat, {
                        text: fmt('MODE UPDATED SUCCESSFULLY', [
                            `✅ New mode: ${MODES[input].emoji} *${MODES[input].label}*`,
                            `💾 Status: Saved successfully`,
                            MODES[input].desc,
                            `To change it again, use: *${prefix}mode public/private/sudo/group/inbox*`
                        ])
                    });
                    return;
                }

                const modeInfo = MODES[current] || MODES.public;
                await client.sendMessage(m.chat, {
                    text: fmt('BOT MODE', [
                        `Active: ${modeInfo.emoji} ${modeInfo.label}`,
                        ``,
                        `PUBLIC  — Everyone can use commands everywhere`,
                        `PRIVATE — Only the bot owner can use commands`,
                        `SUDO    — Owner and approved sudo users only`,
                        `GROUP   — Groups only, DMs ignored`,
                        `INBOX   — DMs only, groups ignored`
                    ])
                });
                return sendModeButtons(current);

            } catch {
                client.sendMessage(m.chat, {
                    text: fmt('BOT MODE', 'Something broke. The database is sulking. Try again.')
                });
            }
        });
    }
};
