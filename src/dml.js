import { commands, aliases, totalCommands } from '../handlers/commandHandler.js';
import { BufferJSON, WA_DEFAULT_EPHEMERAL, generateWAMessageFromContent, proto, generateWAMessageContent, generateWAMessage, prepareWAMessageMedia, areJidsSameUser, getContentType, downloadContentFromMessage } from '@whiskeysockets/baileys';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
import { handlePendingXVideoReply } from '../lib/xvideoSearch.js';
import path from 'path';
import util from 'util';
import speed from 'performance-now';
import { smsg, formatp, tanggal, formatDate, getTime, sleep, clockString, fetchJson, getBuffer, jsonformat, generateProfilePicture, parseMention, getRandom, fetchBuffer, sendJson } from '../lib/botFunctions.js';
import { exec, spawn, execSync } from 'child_process';
import { TelegraPh, UploadFileUgu } from '../lib/toUrl.js';


import status_saver from '../features/status_saver.js';
import gcPresence from '../features/gcPresence.js';
import antitaggc from '../features/antitag.js';
import antilink from '../features/antilink.js';
import { getGroupSettings, updateSetting } from '../database/config.js';
import { getCachedSettings, getCachedSudo, getCachedBanned, getCachedBannedGroups, getCachedSettingsSync, getCachedSudoSync, getCachedBannedSync, getCachedBannedGroupsSync } from '../lib/settingsCache.js';
import { botname, mycode } from '../config/settings.js';
import { cleanupOldMessages } from '../lib/Store.js';
import * as msgStore from '../lib/MessageStore.js';
import antistatusmention from '../features/antistatusmention.js';
import autoai from '../features/autoai.js';
import antiviewonce from '../features/antiviewonce.js';
import autoreact from '../features/autoreact.js';
import dmlaiFeature from '../features/dmlai.js';
import afkFeature from '../features/afk.js';
import mentionResponder from '../features/mentionResponder.js';
import antisticker from '../features/antisticker.js';
import antispam from '../features/antispam.js';
import antibot from '../features/antibot.js';
import antibadword from '../features/antibadword.js';
import antigroupstatus from '../features/antigroupstatus.js';
import antilinkgc from '../features/antilinkgc.js';
import stickerlySession from '../features/stickerlySession.js';
import ownerMiddleware from '../utils/botUtil/Ownermiddleware.js';
import { lidMappingCache, seedParticipants } from '../handlers/smsg.js';
import { resolveTargetJid, resolveSenderJid, resolveQuotedJid } from '../lib/lidResolver.js';
import { getFakeQuoted } from '../lib/fakeQuoted.js';
import { runEval, buildScope, formatResult } from '../lib/evalRunner.js';
import { sendHtml } from '../lib/sendHtml.js';
import { handlePollVoteTap, extractPollVoteId } from '../lib/pollVote.js';
import { primeGroupUsernames, getCachedUsername, resolveTarget as resolveUserTarget, resolveUsernameToJid, resolveMentionsFromText } from '../lib/usernameResolver.js';

const USERNAME_TARGET_COMMANDS = new Set([
    'remove', 'kick', 'yeet', 'boot', 'removemember',
    'promote', 'makeadmin', 'addadmin', 'promoteuser',
    'demote', 'unadmin', 'removeadmin', 'deadmin', 'demoteuser',
    'warn', 'warns', 'warnlist', 'resetwarn', 'warncount', 'warncheck',
    'add', 'invite', 'block', 'unblock', 'ban', 'unban',
    'addsudo', 'delsudo', 'removesudo', 'powner', 'isbot', 'device',
    'pp', 'stalk', 'profile', 'whois', 'username', 'mute', 'unmute'
]);

const fakeQuoted = getFakeQuoted;
const DEV_NUMBER = '255785591288';
const OWNER_NUMBER_ENV = (process.env.OWNER_NUMBER || '').replace(/\D/g, '').slice(-12) || null;

process.setMaxListeners(50);
cleanupOldMessages();

let _dmlPict = Buffer.alloc(0);
try {
    _dmlPict = fs.readFileSync(path.resolve(__dirname, '../dml.jpg'));
} catch (e) {
    _dmlPict = Buffer.alloc(0);
}
setInterval(() => cleanupOldMessages(), 12 * 60 * 60 * 1000);

let _cachedBotNumber = '';
let _cachedBotJid = '';
if (!global._dmlGroupMetaCache) global._dmlGroupMetaCache = new Map();
const _groupMetaCache = global._dmlGroupMetaCache;
const _groupMetaInFlight = new Map();
const GROUP_META_TTL = 300000;
const _botAdminRecheckAt = new Map();
const BOT_ADMIN_RECHECK_MS = 60000;

async function fastGroupMetadata(client, jid) {
      const now = Date.now();
      const cached = _groupMetaCache.get(jid);
      if (cached && (now - cached.time) < GROUP_META_TTL) return cached.data;
      if (_groupMetaInFlight.has(jid)) return _groupMetaInFlight.get(jid);
      const p = (async () => {
          try {
              const meta = await Promise.race([
                  client.groupMetadata(jid),
                  new Promise((_, rej) => setTimeout(() => rej(new Error('meta_timeout')), 5000))
              ]);
              _groupMetaCache.set(jid, { data: meta, time: Date.now() });
              if (_groupMetaCache.size > 200) {
                  const oldest = _groupMetaCache.keys().next().value;
                  _groupMetaCache.delete(oldest);
              }
              return meta;
          } catch (e) {
              return cached?.data || {};
          } finally {
              _groupMetaInFlight.delete(jid);
          }
      })();
      _groupMetaInFlight.set(jid, p);
      return p;
  }

async function downloadMedia(client, message, type) {
    try {
        const stream = await downloadContentFromMessage(message, type);
        let buffer = Buffer.from([]);
        for await (const chunk of stream) {
            buffer = Buffer.concat([buffer, chunk]);
        }
        return buffer;
    } catch (e) {
        return await client.downloadMediaMessage(message);
    }
}

function shouldStoreMessage(m) {
    const remoteJid = m.chat || m.key?.remoteJid;
    if (!remoteJid) return false;
    return !remoteJid.includes('@broadcast') && !remoteJid.includes('@newsletter');
}

const lidScanMissCache = new Map();
const LID_SCAN_MISS_TTL_MS = 60 * 1000;

function resolveLidToPhoneNumber(lidJid) {
    if (!lidJid || !String(lidJid).endsWith('@lid')) return lidJid;
    try {
        const lidNumber = String(lidJid).split('@')[0].split(':')[0].replace(/\D/g, '');
        if (!lidNumber) return lidJid;
        const missAt = lidScanMissCache.get(lidNumber);
        if (missAt && (Date.now() - missAt) < LID_SCAN_MISS_TTL_MS) return lidJid;
        if (missAt) lidScanMissCache.delete(lidNumber);

        let mapped = lidMappingCache.get(lidNumber)
            || (globalThis.lidPhoneCache && globalThis.lidPhoneCache.get(lidNumber));

        if (mapped) {
            const n = String(mapped).split('@')[0].replace(/\D/g, '');
            if (n && n.length >= 7 && n.length <= 15 && n !== lidNumber) {
                return n + '@s.whatsapp.net';
            }
        }

        try {
            const { resolveJidFromLid } = require ? null : null;
        } catch {}
        try {
            // dynamic import path not available sync — read session files directly
            const sessionDirs = [
                path.join(__dirname, '../Session'),
                path.join(process.cwd(), 'Session'),
                path.join(__dirname, '../session')
            ];
            for (const sessionDir of sessionDirs) {
                if (!fs.existsSync(sessionDir)) continue;
                const revFile = path.join(sessionDir, `lid-mapping-${lidNumber}_reverse.json`);
                if (fs.existsSync(revFile)) {
                    const raw = fs.readFileSync(revFile, 'utf-8');
                    const jid = JSON.parse(raw);
                    const n = String(jid).split('@')[0].split(':')[0].replace(/\D/g, '');
                    if (n && n.length >= 7 && n.length <= 15 && n !== lidNumber) {
                        lidMappingCache.set(lidNumber, n);
                        if (globalThis.lidPhoneCache) globalThis.lidPhoneCache.set(lidNumber, n);
                        return n + '@s.whatsapp.net';
                    }
                }
                try {
                    for (const f of fs.readdirSync(sessionDir)) {
                        if (!f.startsWith('lid-mapping-') || !f.endsWith('.json') || f.includes('_reverse')) continue;
                        const pnCandidate = f.replace('lid-mapping-', '').replace('.json', '');
                        if (!/^\d{7,15}$/.test(pnCandidate)) continue;
                        try {
                            const val = JSON.parse(fs.readFileSync(path.join(sessionDir, f), 'utf-8'));
                            const lidVal = String(val).split('@')[0].split(':')[0].replace(/\D/g, '');
                            if (lidVal === lidNumber) {
                                lidMappingCache.set(lidNumber, pnCandidate);
                                if (globalThis.lidPhoneCache) globalThis.lidPhoneCache.set(lidNumber, pnCandidate);
                                return pnCandidate + '@s.whatsapp.net';
                            }
                        } catch {}
                    }
                } catch {}
            }
        } catch {}
        lidScanMissCache.set(lidNumber, Date.now());
        if (lidScanMissCache.size > 2000) lidScanMissCache.delete(lidScanMissCache.keys().next().value);
        return lidJid;
    } catch (e) {
        return lidJid;
    }
}

function getMentionTag(jid) {
