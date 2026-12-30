import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
import { generateWAMessageFromContent, proto, prepareWAMessageMedia } from '@whiskeysockets/baileys';
import { randomUUID } from 'crypto';
import { getDeviceMode } from '../../lib/deviceMode.js';
import { getGreeting } from '../../lib/language.js';
import { getCommandCategories } from '../../lib/menuCommands.js';

const HOSTING_URL = 'https://dmlhosting.com';
const CHANNEL_URL = 'https://whatsapp.com/channel/0029VbBxpbWGehEFobmStf1s';

const getTimeGreeting = () => {
    try { return getGreeting(); } catch {
        const hour = new Date().getHours();
        if (hour >= 5 && hour < 12) return 'Good morning';
        if (hour >= 12 && hour < 17) return 'Good afternoon';
        if (hour >= 17 && hour < 21) return 'Good evening';
        return 'Good night';
    }
};

const activeCatMenus = new Map();

const unwrapContent = (rawMsg) => {
    let content = rawMsg?.message;
    while (content) {
        if (content.deviceSentMessage?.message) { content = content.deviceSentMessage.message; continue; }
        if (content.ephemeralMessage?.message) { content = content.ephemeralMessage.message; continue; }
        if (content.viewOnceMessage?.message) { content = content.viewOnceMessage.message; continue; }
        if (content.viewOnceMessageV2?.message) { content = content.viewOnceMessageV2.message; continue; }
        if (content.viewOnceMessageV2Extension?.message) { content = content.viewOnceMessageV2Extension.message; continue; }
        break;
    }
    return content;
};

const resolveChatIds = async (client, chat) => {
    const ids = new Set([chat]);
    try {
        const lm = client.signalRepository?.lidMapping;
        if (lm?.getPNForLID && chat.endsWith('@lid')) {
            const pn = await lm.getPNForLID(chat);
            if (pn) ids.add(pn);
        }
        if (lm?.getLIDForPN && chat.endsWith('@s.whatsapp.net')) {
            const lid = await lm.getLIDForPN(chat);
            if (lid) ids.add(lid);
        }
    } catch {}
    return ids;
};

const registerCategoryHandler = async (client, m, categories, prefix) => {
    const key = m.chat + '|' + m.sender;
    if (activeCatMenus.has(key)) {
        client.ev.off('messages.upsert', activeCatMenus.get(key).handler);
        activeCatMenus.delete(key);
    }
    const chatIds = await resolveChatIds(client, m.chat);
    const handler = async (update) => {
        try {
            const msg = update.messages?.[0];
            if (!msg?.message || !chatIds.has(msg.key.remoteJid)) return;
            const content = unwrapContent(msg);
            const resp = content?.interactiveResponseMessage?.nativeFlowResponseMessage;
            if (!resp) return;
            let params = {};
            try { params = JSON.parse(resp.paramsJson || '{}'); } catch { return; }
            const selectedId = params.id || params.selectedId;
            if (!selectedId?.startsWith('menu_cat_')) return;
            const catName = selectedId.replace('menu_cat_', '');
            const cat = categories.find(c => c.name === catName);
            if (!cat) return;
            const text = `╭─❏ 「 ${cat.name}」\n` + cat.commands.map(c => `│ *${c}*`).join('\n') + `\n╰───────────────\n> © Powered by Maker Tech`;
            await client.sendMessage(m.chat, { text, mentions: [m.sender] }, { quoted: msg });
        } catch (e) {
            console.log('❌ [MENU CAT]:', e?.message || e);
        }
    };
    client.ev.on('messages.upsert', handler);
    activeCatMenus.set(key, { handler });
    setTimeout(() => {
        if (activeCatMenus.has(key)) {
            client.ev.off('messages.upsert', activeCatMenus.get(key).handler);
            activeCatMenus.delete(key);
        }
    }, 600000);
};

export default {
    name: 'menu',
    aliases: ['commands', 'list', 'cmds', 'm', 'cmd', 'commandlist', 'allcmds'],
    description: 'Displays the Maker Bot command menu',
    run: async (context) => {
        const { client, m, mode, pict, botname, prefix, totalCommands } = context;

        try {
            await client.sendMessage(m.chat, { react: { text: '🤖', key: m.key } }).catch(() => {});
        } catch {}

        const greeting = getTimeGreeting();
        const name = (m.pushName || m.sender?.split('@')[0] || 'User').toString();
        const menuText =
            `╭─❏ 「 Mᴇɴᴜ」\n` +
            `│ \n` +
            `│ ${greeting}, @${m.sender.split('@')[0].split(':')[0]}\n` +
            `│ \n` +
            `│ Bot: ${botname || 'Maker Bot'}\n` +
            `│ Prefix: ${prefix || '.'}\n` +
            `│ Mode: ${mode || 'public'}\n` +
            `│ Commands: ${totalCommands || ''}\n` +
            `│ \n` +
            `│ 🌐 Hosting Site: use button below\n` +
            `│ 📢 WhatsApp Channel: fungua kitufe hapa chini\n` +
            `│ 📂 Categories: use button below or ${prefix || '.'}fullmenu\n` +
            `╰───────────────\n` +
            `> © Powered by Maker Tech`;

        let categories = [];
        try {
            const res = await getCommandCategories();
            categories = res?.categories || [];
        } catch (e) {
            console.log('❌ [MENU cats]:', e?.message || e);
        }

        const catSections = categories.map(cat => ({
            rows: [{
                title: cat.name,
                description: `${cat.commands?.length || 0} commands`,
                id: `menu_cat_${cat.name}`
            }]
        }));

        // 1) Always send a plain text reply first (guarantees user sees a response)
        try {
            if (pict?.length) {
                await client.sendMessage(m.chat, {
                    image: pict,
                    caption: menuText,
                    mentions: [m.sender]
                });
            } else {
                await client.sendMessage(m.chat, {
                    text: menuText,
                    mentions: [m.sender]
                });
            }
        } catch (e) {
            console.log('❌ [MENU text]:', e?.message || e);
            try {
                await client.sendMessage(m.chat, { text: menuText });
            } catch (e2) {
                console.log('❌ [MENU text2]:', e2?.message || e2);
            }
        }

        // 2) Try interactive buttons: Hosting Site + WhatsApp Channel + Categories
        try {
            let imageMsg = null;
            if (pict?.length) {
                try {
                    const media = await prepareWAMessageMedia(
                        { image: pict },
                        { upload: client.waUploadToServer }
                    );
                    imageMsg = media?.imageMessage || null;
                } catch {}
            }

            const header = imageMsg
                ? { title: botname || 'Maker Bot', hasMediaAttachment: true, imageMessage: imageMsg }
                : { title: botname || 'Maker Bot', hasMediaAttachment: false };

            const buttons = [
                {
                    name: 'cta_url',
                    buttonParamsJson: JSON.stringify({
                        display_text: 'Hosting Site',
                        url: HOSTING_URL,
                        merchant_url: HOSTING_URL
                    })
                }
            ];
            buttons.push({
                name: 'cta_url',
                buttonParamsJson: JSON.stringify({
                    display_text: '📢 View Our Channel',
                    url: CHANNEL_URL,
                    merchant_url: CHANNEL_URL
                })
            });
            if (catSections.length) {
                buttons.push({
                    name: 'single_select',
                    buttonParamsJson: JSON.stringify({
                        title: 'Categories',
                        sections: catSections
                    })
                });
            }

            const payload = {
                interactiveMessage: {
                    header,
                    body: { text: `Fungua *Hosting Site*, *View Our Channel* au *Categories*.` },
                    footer: { text: `📢 WhatsApp Channel: ${CHANNEL_URL}` },
                    nativeFlowMessage: {
                        buttons,
                        messageParamsJson: '{}'
                    },
                    contextInfo: {
                        mentionedJid: [m.sender]
                    }
                }
            };

            await client.relayMessage(m.chat, payload, { messageId: randomUUID() });
            if (categories.length) {
                await registerCategoryHandler(client, m, categories, prefix);
            }
        } catch (e) {
            console.log('❌ [MENU interactive]:', e?.message || e);
            // Buttons failed — user already has text menu with hosting link
        }
    }
};
