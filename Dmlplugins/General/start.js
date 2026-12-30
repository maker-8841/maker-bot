import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
import { getSettings } from '../../database/config.js';
import { getDeviceMode } from '../../lib/deviceMode.js';
import { ButtonV2 } from '@whiskeysockets/baileys';
import { getBotBrandImage } from '../../lib/botBranding.js';

export default {
    name: 'start',
    aliases: ['dml-md', 'bot', 'status', 'active', 'check'],
    description: 'Check if bot is alive',
    run: async (context) => {
        const { client, m, mode, pict, botname, text, prefix } = context;
        const botImage = await getBotBrandImage(pict);

        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
        await client.sendMessage(m.chat, { react: { text: '🤖', key: m.reactKey } });

        const dmlMediaPaths = [
            path.join(__dirname, 'Dml'),
            path.join(process.cwd(), 'Dml'),
            path.join(__dirname, '..', 'Dml')
        ];

        let audioFolder = null;
        for (const folderPath of dmlMediaPaths) {
            if (fs.existsSync(folderPath)) { audioFolder = folderPath; break; }
        }

        if (audioFolder) {
            const possibleFiles = [];
            for (let i = 1; i <= 10; i++) {
                for (const ext of ['.mp3', '.m4a', '.ogg', '.opus', '.wav']) {
                    const fullPath = path.join(audioFolder, `menu${i}${ext}`);
                    if (fs.existsSync(fullPath)) possibleFiles.push(fullPath);
                }
            }
            if (possibleFiles.length > 0) {
                const randomFile = possibleFiles[Math.floor(Math.random() * possibleFiles.length)];
                try {
                    await client.sendMessage(m.chat, {
                        audio: { url: randomFile }, ptt: true, mimetype: 'audio/mpeg', fileName: 'maker-bot-start.mp3'
                    });
                } catch (audioError) {
                    console.warn('[START] Greeting audio failed; continuing with text/image response:', audioError?.message || audioError);
                }
            }
        }

        const settings = await getSettings();
        const effectivePrefix = settings.prefix || '.';
        const device = await getDeviceMode();

                let displayJid = m.sender;
        if (displayJid && String(displayJid).endsWith('@lid')) {
            try {
                if (globalThis.resolvePhoneFromLid) {
                    const p = globalThis.resolvePhoneFromLid(displayJid);
                    if (p && !String(p).endsWith('@lid')) {
                        const n = String(p).replace(/\D/g, '');
                        if (n && n.length >= 7 && n.length <= 15) displayJid = n + '@s.whatsapp.net';
                    }
                }
                if (String(displayJid).endsWith('@lid') && client?.signalRepository?.lidMapping?.getPNForLID) {
                    const pn = await client.signalRepository.lidMapping.getPNForLID(displayJid).catch(() => null);
                    if (pn && typeof pn === 'string' && String(pn).includes('@s.whatsapp.net')) {
                        const n = pn.split('@')[0].replace(/\D/g, '');
                        if (n && n.length >= 7 && n.length <= 15) displayJid = n + '@s.whatsapp.net';
                    }
                }
                if (String(displayJid).endsWith('@lid') && m.key) {
                    const alt = m.key.participantAlt || m.key.remoteJidAlt;
                    if (alt && String(alt).endsWith('@s.whatsapp.net')) displayJid = alt;
                }
            } catch {}
        }
        const stillLid = String(displayJid).endsWith('@lid');
        const who = stillLid ? (m.pushName || m.name || 'there') : ('@' + String(displayJid).split('@')[0].split(':')[0].replace(/\D/g, ''));
        const mentionList = stillLid ? [] : [displayJid];

        const bodyText = `╭─❏ 「 Sᴛᴀʀᴛ」\n│ Hey ${who}! ${botname} is active 24/7.\n│ Pick something useful below.\n╰───────────────\n> ©𝐏𝐨𝐰𝐞𝐫𝐞𝐝 𝐁𝐲 Maker Tech`;

        if (botImage && Buffer.isBuffer(botImage) && botImage.length) {
            try {
                await client.sendMessage(m.chat, { image: botImage, caption: bodyText, mentions: mentionList });
            } catch (imageError) {
                console.warn('[START] Logo send failed; continuing with text/buttons:', imageError?.message || imageError);
                await client.sendMessage(m.chat, { text: bodyText, mentions: mentionList });
            }
        } else {
            await client.sendMessage(m.chat, { text: bodyText, mentions: mentionList });
        }

        if (device === 'ios') {
            if (!botImage) await client.sendMessage(m.chat, { text: bodyText, mentions: mentionList });
            return;
        }

        try {
            const btnV2 = new ButtonV2(client);
            btnV2.setBody(bodyText)

                .addButton('𝐌𝐞𝐧𝐮', `${effectivePrefix}menu`)
                .addButton('𝐏𝐢𝐧𝐠', `${effectivePrefix}ping`)
                .addButton('𝐒𝐞𝐭𝐭𝐢𝐧𝐠𝐬', `${effectivePrefix}settings`);
            await btnV2.send(m.chat, { userJid: client.user?.id || '', mentions: mentionList });
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
        } catch {
            if (!botImage) await client.sendMessage(m.chat, { text: bodyText, mentions: mentionList });
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
        }
    } };
