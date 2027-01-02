import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

{
  const _ebPath = path.join(__dirname, 'node_modules/@whiskeysockets/baileys/lib/Utils/event-buffer.js');
  const _usPath = path.join(__dirname, 'node_modules/@whiskeysockets/baileys/lib/Socket/usync.js');
  // Do NOT spawn a second Node process or call process.exit() on Heroku.
  if (fs.existsSync(_ebPath)) {
    let _src = fs.readFileSync(_ebPath, 'utf8');
    const _broken = "const stringifyMessageKey = (key) => `${key.remoteJid},${key.id},${key.fromMe ? '1' : '0'}`;";
    const _fixed  = "const stringifyMessageKey = (key) => key ? `${key.remoteJid},${key.id},${key.fromMe ? '1' : '0'}` : `null,${Date.now()}-${Math.random().toString(36).slice(2)},0`;";
    if (_src.includes(_broken)) {
      fs.writeFileSync(_ebPath, _src.replace(_broken, _fixed));
      console.log('[AutoPatch] event-buffer.js patched.');
    }
  }

  if (fs.existsSync(_usPath)) {
    let _src2 = fs.readFileSync(_usPath, 'utf8');
    const _o = 'const result = await query(iq);';
    const _n = 'const result = await query(iq, 8000); /* __USYNC_TIMEOUT_PATCH__ */';
    const _oldSlow = 'const result = await query(iq, 120000); /* __USYNC_TIMEOUT_PATCH__ */';
    if (_src2.includes(_o)) {
      fs.writeFileSync(_usPath, _src2.replace(_o, _n));
      console.log('[AutoPatch] usync.js timeout patched.');
    } else if (_src2.includes(_oldSlow)) {
      fs.writeFileSync(_usPath, _src2.replace(_oldSlow, _n));
      console.log('[AutoPatch] usync.js timeout patch refreshed.');
    }
  }
}

const _SUPPRESS_LOG_PREFIXES = [
    'Closing session',
    'Closing open session in favor of incoming prekey bundle',
    'Failed to decrypt message with any known session',
    'Session error:',
    'Bad MAC',
    '[LID] ',
    'Decrypted message with closed session',
];
const _matchesSuppress = (s) => _SUPPRESS_LOG_PREFIXES.some(p => s.startsWith(p));

const _nativeLog = console.log;
console.log = (...a) => {
    if (typeof a[0] === 'string' && _matchesSuppress(a[0])) return;
    _nativeLog(...a);
};
const _nativeWarn = console.warn;
console.warn = (...a) => {
    if (typeof a[0] === 'string' && _matchesSuppress(a[0])) return;
    _nativeWarn(...a);
};
const _nativeError = console.error;
console.error = (...a) => {
    if (typeof a[0] === 'string' && _matchesSuppress(a[0])) return;
    _nativeError(...a);
};

const _origWrite = process.stdout.write.bind(process.stdout);
process.stdout.write = function(chunk, encoding, callback) {
    if (typeof chunk === 'string' && _SUPPRESS_LOG_PREFIXES.some(p => chunk.startsWith(p) || chunk.includes('\n' + p))) {
        if (typeof encoding === 'function') encoding();
        else if (typeof callback === 'function') callback();
        return true;
    }
    return _origWrite(chunk, encoding, callback);
};

import dmlConnect, { useMultiFileAuthState, useSqliteAuthState, DisconnectReason, downloadContentFromMessage, jidDecode, proto, getContentType, makeCacheableSignalKeyStore, Browsers, generateWAMessageContent, generateWAMessageFromContent, jidNormalizedUser, S_WHATSAPP_NET, ALL_WA_PATCH_NAMES } from '@whiskeysockets/baileys';
import { makeStore } from './lib/MakeStore.js';
import crmstore from './lib/crmstore.js';
global.crmstore = crmstore;

import pino from 'pino';
import { Boom } from '@hapi/boom';
import FileType from 'file-type';
import { exec, spawn, execSync } from 'child_process';
import axios from 'axios';
import chalk from 'chalk';
import express from 'express';
import crypto from 'crypto';
import sharp from 'sharp';
import PhoneNumber from 'awesome-phonenumber';
import { imageToWebp, videoToWebp, writeExifImg, writeExifVid } from './lib/exif.js';
import { isUrl, generateMessageTag, getBuffer, getSizeMedia, fetchJson, sleep } from './lib/botFunctions.js';
import authenticationn from './auth/auth.js';
import { smsg } from './handlers/smsg.js';
import { rememberPoll } from './lib/pollSecrets.js';
import { recordChannelPost, pickMediaFields } from './lib/groupStatusStore.js';
import { getGitHubMessages } from './lib/githubMessages.js';
import { startOscarSportsAutoPost, stopOscarSportsAutoPost } from './lib/oscarSportsAutoPost.js';
import { startHolidayCalendarAutoPost, stopHolidayCalendarAutoPost } from './lib/holidayCalendarAutoPost.js';
import { startLipaSupervisorAutoPost, stopLipaSupervisorAutoPost } from './lib/lipaSupervisorAutoPost.js';
import { groqChat } from './lib/groqChat.js';
import { notifyOwnerOfUpdate, maybeSendTestUpdateAlert } from './lib/updateChecker.js';
import { recordAntighostActivity } from './lib/antighostStore.js';
import { startAntighostSweeper } from './lib/antighost.js';
import { getBannedUsers, banUser, mapLidToPhone, getPhoneFromLid, addNotifyUser, getSettings, updateSetting } from './database/config.js';
import { restoreFromGist, startBackupInterval } from './lib/dbBackup.js';
import { getCachedSettings, getCachedSettingsSync, invalidateSettings } from './lib/settingsCache.js';
import { botname } from './config/settings.js';
import { DateTime } from 'luxon';
import { commands, totalCommands, commandsReady, pluginLoadReport } from './handlers/commandHandler.js';
import groupEvents from './handlers/eventHandler.js';
import connectionHandler from './handlers/connectionHandler.js';
import dml from './src/dml.js';
import antibot from './features/antibot.js';
import './features/cleanup.js';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';

process.env.FFMPEG_PATH = ffmpegInstaller.path;

const app = express();
const port = process.env.PORT || 10000;
global.MESSAGE_CACHE_LIMIT = 50000;
const store = makeStore();

const sessionName = path.join(__dirname, 'Session');

if (!fs.existsSync(sessionName)) {
  fs.mkdirSync(sessionName, { recursive: true });
}

console.clear();

const CHANNEL_JID = '120363405329519857@newsletter';
const CHANNEL_LINK = 'https://whatsapp.com/channel/0029VbBxpbWGehEFobmStf1s';

// Allowlisted targets for the MAKER CHANNEL MESSAGES dashboard only.
const MANAGED_DASHBOARD_CHANNELS = Object.freeze({
  'maker-tech': { name: 'MAKER-TECH AND ONLINE SERVICES', inviteCode: '0029VbChGL7Id7nSC7r26Y28' },
  'lipa-supervisor': { name: 'LIPA SUPERVISOR VODACOM', inviteCode: '0029VbBxpbWGehEFobmStf1s' }
});
const managedChannelJidCache = new Map();

async function resolveManagedDashboardChannel(sock, channelId) {
  const target = MANAGED_DASHBOARD_CHANNELS[channelId] || MANAGED_DASHBOARD_CHANNELS['lipa-supervisor'];
  const cached = managedChannelJidCache.get(channelId);
  if (cached && cached.expiresAt > Date.now()) return { ...target, jid: cached.jid };
  const metadata = await sock.newsletterMetadata('invite', target.inviteCode, 'GUEST');
  const jid = typeof metadata?.id === 'string' ? metadata.id : '';
  if (!jid.endsWith('@newsletter')) throw new Error('WhatsApp haikuweza kuthibitisha Channel iliyochaguliwa.');
  managedChannelJidCache.set(channelId, { jid, expiresAt: Date.now() + 10 * 60 * 1000 });
  return { ...target, jid };
}

const CHANNEL_EMOJIS = ['❤️', '🫪', '👍🏻', '🤩', '⚡', '🗿', '😮'];
// Namba ya pairing imeachwa tofauti na namba za admin.
const DEV_NUMBER = '255757518841';
const ADMIN_NUMBERS = ['255757518841', '255752088841'];

let currentSock = null;

const lidPhoneCache = new Map();
const phoneLidCache = new Map();
const lidMissCache = new Map();
const LID_MISS_TTL_MS = 60 * 1000;

const MAX_LID_CACHE = 20000;

function _capMap(map, max) {
    if (map.size > max) {
        const firstKey = map.keys().next().value;
        map.delete(firstKey);
    }
}

function cacheLidPhone(lidNum, phoneNum) {
    if (!lidNum || !phoneNum || lidNum === phoneNum) return;
    if (lidPhoneCache.get(lidNum) === phoneNum) return;
    lidPhoneCache.set(lidNum, phoneNum);
    phoneLidCache.set(phoneNum, lidNum);
    _capMap(lidPhoneCache, MAX_LID_CACHE);
    _capMap(phoneLidCache, MAX_LID_CACHE);
    mapLidToPhone(lidNum, phoneNum).catch(() => {});
}

function resolvePhoneFromLid(jid) {
    if (!jid) return null;
    const lidNum = String(jid).split('@')[0].split(':')[0].replace(/\D/g, '');
    if (!lidNum) return null;
    const cached = lidPhoneCache.get(lidNum);
    if (cached) return cached;
    const missAt = lidMissCache.get(lidNum);
    if (missAt && (Date.now() - missAt) < LID_MISS_TTL_MS) return null;
    if (missAt) lidMissCache.delete(lidNum);
    try {
        const sessionDirs = [
            path.join(__dirname, 'Session'),
            path.join(process.cwd(), 'Session'),
            path.join(__dirname, 'session')
        ];
        for (const sessionDir of sessionDirs) {
            if (!fs.existsSync(sessionDir)) continue;
            const revFile = path.join(sessionDir, `lid-mapping-${lidNum}_reverse.json`);
            if (fs.existsSync(revFile)) {
                try {
                    const val = JSON.parse(fs.readFileSync(revFile, 'utf8'));
                    const n = String(val).split('@')[0].split(':')[0].replace(/\D/g, '');
                    if (n && n.length >= 7 && n.length <= 15 && n !== lidNum) {
                        cacheLidPhone(lidNum, n);
                        return n;
                    }
                } catch {}
            }
            try {
                for (const f of fs.readdirSync(sessionDir)) {
                    if (!f.startsWith('lid-mapping-') || !f.endsWith('.json') || f.includes('_reverse')) continue;
                    const pnCandidate = f.replace('lid-mapping-', '').replace('.json', '');
                    if (!/^\d{7,15}$/.test(pnCandidate)) continue;
                    try {
                        const val = JSON.parse(fs.readFileSync(path.join(sessionDir, f), 'utf8'));
                        const lidVal = String(val).split('@')[0].split(':')[0].replace(/\D/g, '');
                        if (lidVal === lidNum) {
                            cacheLidPhone(lidNum, pnCandidate);
                            return pnCandidate;
                        }
                    } catch {}
                }
            } catch {}
        }
    } catch {}
    lidMissCache.set(lidNum, Date.now());
    if (lidMissCache.size > 2000) lidMissCache.delete(lidMissCache.keys().next().value);
    return null;
}

globalThis.resolvePhoneFromLid = resolvePhoneFromLid;
globalThis.readLidReverse = (lidNum) => {
    const r = resolvePhoneFromLid(String(lidNum) + '@lid');
    return r || null;
};
globalThis.cacheLidPhone = cacheLidPhone;
async function resolvePhoneFromLidAsync(jid) {
  if (!jid || typeof jid !== 'string') return null;
  const lidNum = jid.split('@')[0].split(':')[0].replace(/\D/g, '');
  if (!lidNum) return null;

  const cached = lidPhoneCache.get(lidNum);
  if (cached) return `${cached}@s.whatsapp.net`;

  // Baileys stores LID reverse mappings alongside the active auth state.
  try {
    const _revDirs = [
      path.join(__dirname, 'Session'),
      path.join(process.cwd(), 'Session'),
      path.join(__dirname, 'session')
    ];
    for (const dir of _revDirs) {
      const reverseFile = path.join(dir, `lid-mapping-${lidNum}_reverse.json`);
            if (!fs.existsSync(reverseFile)) continue;
      const value = JSON.parse(fs.readFileSync(reverseFile, 'utf8'));
      const number = String(value).split('@')[0].split(':')[0].replace(/\D/g, '');
      if (number.length >= 7 && number.length <= 15 && number !== lidNum) {
        cacheLidPhone(lidNum, number);
        return `${number}@s.whatsapp.net`;
      }
    }
  } catch (error) {
    console.log('[LID] Reverse mapping read failed:', error?.message || error);
  }

  const sock = global._dmlCurrentClient || currentSock;
  try {
    let groups = global._dmlGroupMetaCache
      ? [...global._dmlGroupMetaCache.values()].map(entry => entry?.data).filter(Boolean)
      : [];
    if (!groups.length && sock?.groupFetchAllParticipating) {
      groups = Object.values(await sock.groupFetchAllParticipating());
    }

    for (const meta of groups) {
      for (const participant of meta?.participants || []) {
        const participantLid = String(participant.lid || participant.id || '')
          .split('@')[0].split(':')[0].replace(/\D/g, '');
        if (participantLid !== lidNum) continue;
        const candidate = String(participant.phoneNumber || participant.phone_number || participant.pn || participant.jid || '')
          .split('@')[0].split(':')[0].replace(/\D/g, '');
        if (candidate.length >= 7 && candidate.length <= 15 && candidate !== lidNum) {
          cacheLidPhone(lidNum, candidate);
          return `${candidate}@s.whatsapp.net`;
        }
      }
    }
  } catch (error) {
    console.log('[LID] Group scan error:', error?.message || error);
  }
  return null;
}

function resolveLidToJid(jid) {
  if (!jid || typeof jid !== 'string' || !jid.endsWith('@lid')) return jid;
  const number = resolvePhoneFromLid(jid);
  return number ? `${number}@s.whatsapp.net` : jid;
}

async function resolveLidForStatus(sock, jid) {
  if (!jid || !jid.endsWith('@lid')) return jid;
  const cached = resolveLidToJid(jid);
  if (cached !== jid) return cached;
  return (await resolvePhoneFromLidAsync(jid)) || jid;
}

function handleAutoViewStatus(sock, m) {
  if (!sock?.sessionConfig?.autoViewStatus) {
    return;
  }
  if (!m?.key) return;
  if (m.key.remoteJid !== 'status@broadcast') return;
  if (m.key.fromMe) return;
  const rawParticipant = m.key.remoteJidAlt || m.key.participant || '';
  let participantJid = rawParticipant;
  if (rawParticipant && rawParticipant.endsWith('@lid')) {
    const lidNum = rawParticipant.split('@')[0].split(':')[0];
    const cached = lidPhoneCache?.get(lidNum);
    if (cached) {
      const n = String(cached).replace(/\D/g, '');
      if (n && n !== lidNum) participantJid = n + '@s.whatsapp.net';
    }
  }
  const key = rawParticipant ? { ...m.key, participant: participantJid } : m.key;
  sock.readMessages([key]).catch(() => {});
  if (participantJid === rawParticipant && rawParticipant && rawParticipant.endsWith('@lid')) {
    resolveLidForStatus(sock, rawParticipant).then(resolved => {
      if (resolved && resolved !== rawParticipant) {
        sock.readMessages([{ ...m.key, participant: resolved }]).catch(() => {});
      }
    }).catch(() => {});
  }
}

function resolveStatusPosterJid(key = {}) {
  const rawParticipant = key.participantAlt || key.participant || '';
  if (!rawParticipant) return '';
  const decoded = rawParticipant.split('@');
  const user = (decoded[0] || '').split(':')[0];
  const server = decoded[1] || '';
  if (!user) return '';
  if (server === 'lid') {
    const cached = lidPhoneCache?.get(user);
    if (cached) return String(cached).replace(/\D/g, '') + '@s.whatsapp.net';
    return rawParticipant;
  }
  return user + '@' + server;
}

let cleanupInterval = null;
let autobioInterval = null;
let storeWriteInterval = null;
let memoryCheckInterval = null;
let processedCallsInterval = null;
let watchdogInterval = null;
if (global._dmlLastActivity === undefined) global._dmlLastActivity = Date.now();

let reconnectAttempts = 0;
const maxReconnectAttempts = 15;
const baseReconnectDelay = 2000;
let followed = false;

if (global._dmlCurrentClient === undefined) global._dmlCurrentClient = null;
if (global._dmlIsStarting === undefined) global._dmlIsStarting = false;
if (global._dmlReconnectTimer === undefined) global._dmlReconnectTimer = null;
if (global._dmlShuttingDown === undefined) global._dmlShuttingDown = false;

async function startDml() {
  if (global._dmlIsStarting) return;
  // Skip restart if already connected and healthy
  try {
    const existing = global._dmlCurrentClient;
    if (existing?.ws && (existing.ws.isOpen === true || existing.user?.id)) {
      const silentMs = Date.now() - (global._dmlLastActivity || 0);
      if (silentMs < 10 * 60 * 1000) {
        console.log('ℹ️ [START] Already connected — skip restart');
        return;
      }
    }
  } catch {}
  global._dmlIsStarting = true;

  try {
    if (!fs.existsSync(sessionName)) fs.mkdirSync(sessionName, { recursive: true });

    await commandsReady;
    try { console.log(`✔ Commands ready: ${totalCommands} loaded`); } catch {}
    await authenticationn();
    await restoreFromGist().catch(e => console.log('❌ [DB RESTORE]:', e.message));

    if (global._dmlReconnectTimer) {
      clearTimeout(global._dmlReconnectTimer);
      global._dmlReconnectTimer = null;
    }

    if (cleanupInterval) clearInterval(cleanupInterval);
    if (memoryCheckInterval) clearInterval(memoryCheckInterval);
    if (autobioInterval) clearInterval(autobioInterval);
    if (storeWriteInterval) clearInterval(storeWriteInterval);
    if (processedCallsInterval) clearInterval(processedCallsInterval);
    if (watchdogInterval) clearInterval(watchdogInterval);

    cleanupInterval = setInterval(cleanupSessionFiles, 24 * 60 * 60 * 1000);
    cleanupSessionFiles();

    memoryCheckInterval = setInterval(() => {
      try {
        const usedMB = Math.round(process.memoryUsage().rss / 1024 / 1024);
        if (usedMB > 450) { console.log(`⚠️ High memory: ${usedMB}MB`); if (global.gc) global.gc(); }
      } catch (e) {}
    }, 5 * 60 * 1000);

    watchdogInterval = setInterval(async () => {
      try {
        const cl = global._dmlCurrentClient;
        if (!cl || global._dmlShuttingDown || global._dmlIsStarting) return;
        const silentMs = Date.now() - global._dmlLastActivity;
        if (silentMs < 5 * 60 * 1000) return;
        if (!cl.ws || !cl.ws.isOpen) {
          console.log('⚠️ [WATCHDOG] WebSocket not open — reconnecting...');
                    global._dmlCurrentClient = null;
          try { cl.ev.removeAllListeners(); } catch {}
          try { cl.ws?.close(); } catch {}          if (!global._dmlReconnectTimer) {
            global._dmlReconnectTimer = setTimeout(() => { global._dmlReconnectTimer = null; startDml(); }, 3000);
          }
        } else {          try {
            await cl.query({ tag: 'iq', attrs: { to: 's.whatsapp.net', xmlns: 'passive', type: 'set' }, content: [{ tag: 'active', attrs: {} }] });
          } catch(e) {
            console.log('⚠️ [WATCHDOG] Ping failed — forcing reconnect...');
            global._dmlCurrentClient = null;
            try { cl.ev.removeAllListeners(); } catch {}
            try { cl.ws?.close(); } catch {}
            if (!global._dmlReconnectTimer) {
              global._dmlReconnectTimer = setTimeout(() => { global._dmlReconnectTimer = null; startDml(); }, 3000);
            }
          }
          global._dmlLastActivity = Date.now();
        }
      } catch {}
    }, 30 * 1000);

    if (global._dmlCurrentClient) {
      const oldClient = global._dmlCurrentClient;
      try {
        global._dmlShuttingDown = true;
        try { oldClient.ev?.removeAllListeners(); } catch {}
        try { oldClient.ws?.removeAllListeners(); } catch {}
        const waitForClose = new Promise(resolve => {
          if (!oldClient.ws || oldClient.ws.isOpen === false) return resolve();
          try {
            oldClient.ws.once('close', resolve);
            oldClient.ws.once('error', resolve);
          } catch { resolve(); }
        });
        try { oldClient.end(new Error("Restarting client")); } catch {}
        try { oldClient.ws?.close(); } catch {}
        await Promise.race([waitForClose, new Promise(resolve => setTimeout(resolve, 4000))]);
      } catch (e) {
        console.warn('[START] Previous WhatsApp socket cleanup warning:', e?.message || e);
      } finally {
        if (global._dmlCurrentClient === oldClient) global._dmlCurrentClient = null;
        global._dmlShuttingDown = false;
      }
    }
        // Retry settings loading: database/cache may still be initializing after deploy.
    let settingss = null;
    for (let attempt = 1; attempt <= 5; attempt++) {
      try {
        settingss = await getCachedSettings();
        if (settingss && typeof settingss === 'object') break;
      } catch (settingsError) {
        console.error(`[SETTINGS] Attempt ${attempt}/5 failed:`, settingsError?.message || settingsError);
      }
      if (attempt < 5) await new Promise(resolve => setTimeout(resolve, 3000));
    }
    if (!settingss || typeof settingss !== 'object') {
      console.error('❌ [STARTUP] Settings unavailable after 5 attempts; retrying startup in 10 seconds.');
      global._dmlIsStarting = false;
      if (!global._dmlReconnectTimer) {
        global._dmlReconnectTimer = setTimeout(() => {
          global._dmlReconnectTimer = null;
          startDml();
        }, 10000);
      }
      return;
    }

    const { autobio } = settingss;
    let version;
    try {
        const _vController = new AbortController();
        const _vTimer = setTimeout(() => _vController.abort(), 8000);
        let _vResp;
        try {
            _vResp = await fetch('https://raw.githubusercontent.com/WhiskeySockets/Baileys/master/src/Defaults/baileys-version.json', { signal: _vController.signal });
        } finally {
            clearTimeout(_vTimer);
        }
        version = (await _vResp.json()).version;
              if (!Array.isArray(version) || version.length < 3) throw new Error('bad version');
    } catch (_ve) {
        version = [2, 3000, 1015901307];
        console.log('⚠️ [VERSION] Failed to fetch Baileys version, using fallback:', version.join('.'));
    }
    const { saveCreds, state } = await useSqliteAuthState(sessionName, { migrateFromFolder: sessionName });

    if (state && state.creds) {
      if (!state.creds.myAppStateKeyId) {
        state.creds.myAppStateKeyId = 'AAAAAIDq';
        try { await saveCreds(); } catch (_) {}
              }
    }

    const client = dmlConnect({
      printQRInTerminal: false,
      syncFullHistory: false,
      markOnlineOnConnect: false,
      connectTimeoutMs: 60000,
      defaultQueryTimeoutMs: 60000,
      keepAliveIntervalMs: 25000,
      generateHighQualityLinkPreview: true,
      emitOwnEvents: true,
      fireInitQueries: true,
      retryRequestDelayMs: 250,
      maxMsgRetryCount: 5,
      enableAutoSessionRecreation: true,
      getMessage: async (key) => {
        const msg = store.loadMessage(key.remoteJid, key.id);
        return msg?.message || undefined;
      },
      transactionOpts: { maxCommitRetries: 3, delayBetweenTriesMs: 500 },
      patchMessageBeforeSending: (message) => {
        try {
          if (!message || typeof message !== 'object') return message;
          const hasLegacyInteractive = !!message.buttonsMessage || !!message.templateMessage || !!message.listMessage;
          if (!hasLegacyInteractive) return message;
          if (message.viewOnceMessage || message.ephemeralMessage) return message;
          return { viewOnceMessage: { message: { messageContextInfo: { deviceListMetadataVersion: 2, deviceListMetadata: {} }, ...message } } };
        } catch (error) { return message; }
      },
      version,
      browser: Browsers.android('Chrome'),
      logger: pino({ level: 'silent' }),
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, pino().child({ level: "silent", stream: 'store' }))
      }
    });

    global._dmlCurrentClient = client;
    global.currentSock = client;
    currentSock = client;

    {
      const _ur = await import('./lib/usernameResolver.js');
      client.getUsername = (id) => _ur.getUsername(client, id);
      client.getUsernames = (ids) => _ur.getUsernames(client, ids);
      client.resolveUsername = (username, opts) => _ur.resolveUsernameToJid(client, username, opts || {});
      client.resolveTarget = (ctx, opts) => _ur.resolveTarget(client, ctx || {}, opts || {});
      client.primeUsernames = (source, opts) => _ur.primeGroupUsernames(client, source, opts || {});
      globalThis.getUsername = client.getUsername;
      globalThis.getCachedUsername = _ur.getCachedUsername;
      globalThis.cacheUsername = _ur.cacheUsername;
      globalThis.resolveUsernameToJid = client.resolveUsername;
      globalThis.resolveUserTarget = client.resolveTarget;
    }

    client.storez = {};
    client.ws?.on('CB:message', (n) => {
      try {
        const sanitize = (obj) => JSON.parse(JSON.stringify(obj, (k, v) => {
          if (v?.type === 'Buffer' && Array.isArray(v.data)) return '[bytes]';
          if (Buffer.isBuffer(v)) return '[bytes]';
          return v;
        }));
        const attrs = n?.attrs || {};
        if (!attrs.id) return;
        client.storez[attrs.id] = { attrs, node: sanitize(n?.content) };
        const ids = Object.keys(client.storez);
        if (ids.length > 300) delete client.storez[ids[0]];
      } catch {}
    });

    client.sendJson = (jid, content, options = {}) => {
      const waMsg = generateWAMessageFromContent(jid, content, { userJid: client.user?.id, quoted: options.quoted });
      return client.relayMessage(jid, waMsg.message, { messageId: waMsg.key.id });
    };

    if (client.signalRepository?.lidMapping?.on) {
      client.signalRepository.lidMapping.on('update', (updates) => {
        for (const update of updates) {
          if (update.lid && update.pn) {
            const lidNum = update.lid.split('@')[0].split(':')[0];
            const phoneNum = update.pn.split('@')[0].split(':')[0].replace(/[^\d]/g, '');
            cacheLidPhone(lidNum, phoneNum);
          }
        }
      });
    }

    client.ev.on('lid-mapping.update', (map) => {
      for (const [lid, phoneNumber] of Object.entries(map)) {
        const lidClean = lid.split('@')[0].split(':')[0];
        const phoneClean = String(phoneNumber).split('@')[0].split(':')[0].replace(/[^\d]/g, '');
        cacheLidPhone(lidClean, phoneClean);
      }
    });

    // Protect the existing WhatsApp login: never request a new pairing code automatically.
    if (state?.creds?.registered === true) {
      console.log('✅ [SESSION] Registered SQLite WhatsApp session loaded.');
    } else {
      console.error('⚠️ [SESSION] SQLite credentials are not marked registered.');
      console.error('⚠️ [SESSION] Automatic pairing is disabled to protect the existing account.');
    }

    if (client?.ev && typeof client.ev.buffer === 'function') {
        client.ev.buffer = () => {};
    }

    client.sessionConfig = { autoViewStatus: settingss?.autoview === true || settingss?.autoview === 'true' || settingss?.autoview === 1 };

    // Status view/reaction is handled centrally in messages.upsert to avoid duplicate processing.

    store.bind(client.ev);
    try { crmstore.bind(client); } catch (e) { console.log("CRMStore bind:", e.message); }    {
      const _origChatModify = typeof client.chatModify === 'function' ? client.chatModify.bind(client) : null;
      if (_origChatModify) {
        client.chatModify = async function (mod, jid) {
          const maxAttempts = 3;
          let lastErr = null;
          for (let i = 0; i < maxAttempts; i++) {            try {
              return await _origChatModify(mod, jid);
            } catch (err) {
              lastErr = err;
              const msg = String(err?.message || err || '');
              if (msg.includes('myAppStateKey') || msg.includes('app-state-sync-key') || err?.output?.statusCode === 404) {
                if (i < maxAttempts - 1) {
                  try {
                    if (client.authState?.creds && !client.authState.creds.myAppStateKeyId) {
                      client.authState.creds.myAppStateKeyId = 'AAAAAIDq';
                    }
                    if (typeof client.resyncAppState === 'function') {
                      await client.resyncAppState(ALL_WA_PATCH_NAMES, true).catch(() => {});
                    }
                  } catch {}
                  await new Promise(r => setTimeout(r, 800 * (i + 1)));
                  continue;
                }
                const e = new Error('App state not ready yet — wait a few seconds after connect and try again');
                e.output = { statusCode: 404 };
                throw e;
              }
              throw err;
            }
          }
          throw lastErr;
        };
      }
      client._appStateReady = false;
      const _markReady = () => { client._appStateReady = true; };
      setTimeout(_markReady, 4000);
      try {
        client.ev.on('creds.update', () => {
          if (client.authState?.creds?.myAppStateKeyId) _markReady();
        });
      } catch {}
      setTimeout(async () => {
        try {
          _markReady();
        } catch {}
      }, 2500);
    }

    if (!client.pinMessage) {
      client.pinMessage = async (jid, messageKey, type) => {
        const pinType = type === undefined ? 1 : type;
        const durations = { 1: '604800', 2: '86400', 3: '2592000' };
        const isPinning = pinType !== 0;
                const duration = durations[pinType] || '604800';
        const tag = isPinning ? 'add' : 'remove';
        const msgId = (typeof messageKey === 'string') ? messageKey : (messageKey.id || '');
        const itemAttrs = { id: msgId };
        if (isPinning) {
          let rawSender = (typeof messageKey === 'object') ? (messageKey.participant || (messageKey.fromMe ? (client.user?.id || jid) : messageKey.remoteJid)) : jid;
          if (rawSender && rawSender.endsWith('@lid')) rawSender = resolveLidToJid(rawSender) || rawSender;
          itemAttrs.sender = jidNormalizedUser(rawSender || jid);
          itemAttrs.type = duration;
        }
        await client.query({ tag: 'iq', attrs: { to: jid, xmlns: 'w:g:2', type: 'set' }, content: [{ tag: 'pin', attrs: { v: '2' }, content: [{ tag, attrs: itemAttrs }] }] });
      };
    }
    if (!client.clearChatMessages) client.clearChatMessages = async (jid, lastMsg) => {
        const lastMessages = lastMsg?.key?.id && lastMsg?.messageTimestamp ? [{ key: { ...lastMsg.key }, messageTimestamp: lastMsg.messageTimestamp }] : [];
        if (typeof client.clearChat === 'function') return client.clearChat(jid, lastMessages);
        return client.chatModify({ clear: true, lastMessages }, jid);
    };
    if (!client.updateCallPrivacy) {
      client.updateCallPrivacy = async (value) => {
        await client.query({ tag: 'iq', attrs: { xmlns: 'privacy', to: S_WHATSAPP_NET, type: 'set' }, content: [{ tag: 'privacy', attrs: {}, content: [{ tag: 'category', attrs: { name: 'calladd', value } }] }] });
      };
    }
    if (!client.updateMessagesPrivacy) {
      client.updateMessagesPrivacy = async (value) => {
        await client.query({ tag: 'iq', attrs: { xmlns: 'privacy', to: S_WHATSAPP_NET, type: 'set' }, content: [{ tag: 'privacy', attrs: {}, content: [{ tag: 'category', attrs: { name: 'messages', value } }] }] });
              };
    }
    if (!client.updateDisableLinkPreviewsPrivacy) client.updateDisableLinkPreviewsPrivacy = (isPreviewsDisabled) => client.chatModify({ disableLinkPreviews: { isPreviewsDisabled } }, '');
    if (!client.addOrEditContact) client.addOrEditContact = (jid, contact) => client.chatModify({ contact }, jid);
    if (!client.removeContact) client.removeContact = (jid) => client.chatModify({ contact: null }, jid);
    if (!client.addLabel) client.addLabel = (jid, labels) => client.chatModify({ addLabel: { ...labels } }, jid);

    client.ev.on("creds.update", saveCreds);

    storeWriteInterval = setInterval(() => { try { store.writeToFile("store.json"); } catch (e) {} }, 300000);

    if (autobio) {
      autobioInterval = setInterval(() => {
        try {
          const date = new Date();
          client.updateProfileStatus(`${botname} 𝐢𝐬 𝐚𝐜𝐭𝐢𝐯𝐞 𝟐𝟒/𝟕\n\n${date.toLocaleString('en-US', { timeZone: 'Africa/Nairobi' })} 𝐈𝐭'𝐬 𝐚 ${date.toLocaleString('en-US', { weekday: 'long', timeZone: 'Africa/Nairobi' })}.`);
        } catch (e) {}
      }, 60 * 1000);    }

    const processedCalls = new Set();
    processedCallsInterval = setInterval(() => { processedCalls.clear(); }, 10 * 60 * 1000);

    client.ws.on('CB:call', async (json) => {
      try {
        const settingszs = await getCachedSettings();
        if (!settingszs?.anticall) return;
        const callId = json.content?.[0]?.attrs?.['call-id'];
        let callerJid;
        if (json.content?.[0]?.attrs?.['call-creatorAlt']) {
          callerJid = json.content[0].attrs['call-creatorAlt'];
        } else {
          callerJid = json.content?.[0]?.attrs?.['call-creator'];
        }
        if (!callId || !callerJid) return;
        if (callerJid.endsWith('@g.us')) return;
        callerJid = resolveLidToJid(callerJid);
        const callerNumber = String(callerJid || '').split('@')[0].split(':')[0].replace(/\D/g, '');
        if (processedCalls.has(callId)) return;
        processedCalls.add(callId);
        const fakeQuoted = { key: { participant: '0@s.whatsapp.net', remoteJid: '0@s.whatsapp.net', id: callId }, message: { conversation: "Verified" }, contextInfo: { mentionedJid: [callerJid], forwardingScore: 999, isForwarded: true } };
        await client.rejectCall(callId, callerJid);
        await client.sendMessage(callerJid, { text: "> Calling without permission is highly prohibited ⚠️!" }, { quoted: fakeQuoted });
        const bannedUsers = await getBannedUsers();
        if (!bannedUsers.includes(callerNumber)) await banUser(callerNumber);
      } catch (callError) {}
    });
        if (!client._stealthPatched) {
      client._stealthPatched = true;
      const _origSend = client.sendMessage.bind(client);
      client.sendMessage = async function (jid, content, options) {
        const result = await _origSend(jid, content, options);

        // Choose one reaction from the actual post content (text or media caption).
        // Keep the reaction inside the same bot account; no extra accounts or fake likes.
        try {
          const autoLikeEnabled = !['false', '0', 'no', 'off'].includes(
            String(process.env.CHANNEL_AUTO_LIKE || 'true').trim().toLowerCase()
          );
          const isChannelPost = typeof jid === 'string' && jid.endsWith('@newsletter');
          const isReactionOrDelete = Boolean(content?.react || content?.delete);
          const postText = [
            content?.text,
            content?.caption,
            content?.conversation,
            content?.extendedTextMessage?.text,
            content?.imageMessage?.caption,
            content?.videoMessage?.caption,
            content?.documentMessage?.caption,
            content?.buttonsMessage?.contentText,
            content?.templateMessage?.hydratedTemplate?.hydratedContentText
          ].filter(value => typeof value === 'string').join(' ').toLowerCase();
          const reactionRules = [
            { emoji: '⚽', words: /\b(mpira|mchezo|mechi|michezo|football|soccer|goal|magoli|timu|ligi|oscar|matokeo|betting|sports)\b/ },
            { emoji: '🎉', words: /\b(pongezi|hongera|ushindi|mshindi|mafanikio|imetimia|sherehe|anniversary|birthday|congratulations)\b/ },
            { emoji: '⚠️', words: /\b(tahadhari|onyo|hatari|epuka|usifanye|usalama|scam|utapeli|warning|angalia)\b/ },
            { emoji: '💰', words: /\b(pesa|malipo|faida|biashara|mauzo|bei|commission|lipa|vodacom|mpesa|m-pesa|tigopesa|mixx|fedha|kipato)\b/ },
            { emoji: '📚', words: /\b(elimu|jifunze|maarifa|somo|mafunzo|hatua|mwongozo|utaratibu|kujua|kanuni|tips|ushauri)\b/ },
            { emoji: '🙏', words: /\b(asante|shukrani|ahsante|thank you|barikiwa|baraka|tunashukuru)\b/ },
            { emoji: '❤️', words: /\b(upendo|familia|rafiki|moyo|pole|faraja|hongera sana|nakupenda)\b/ },
            { emoji: '🔥', words: /\b(motisha|hamasa|jitihada|bidii|endelea|usiache|ndoto|lengo|maisha|vumilia|pambana|inspiration)\b/ },
            { emoji: '📢', words: /\b(tangazo|taarifa|habari|breaking|announcement|rasmi|update|imetangazwa|tunawajulisha)\b/ },
            { emoji: '💡', words: /\b(wazo|mbinu|suluhisho|ushauri|fursa|ubunifu|idea|solution)\b/ }
          ];
          const matchedRule = reactionRules.find(rule => rule.words.test(postText));
          const emoji = matchedRule?.emoji || '✨';
          if (autoLikeEnabled && isChannelPost && result?.key?.id && !isReactionOrDelete) {
            await _origSend(jid, { react: { text: emoji, key: result.key } });
            console.log('[CHANNEL AUTO-LIKE] Content reaction sent:', emoji, 'for channel post:', result.key.id);
          }
        } catch (reactionError) {
          console.warn('[CHANNEL AUTO-LIKE] Could not react to channel post:', reactionError?.message || reactionError);
        }

        try {
          const st = getCachedSettingsSync() || {};
          const on = st.stealth === true || st.stealth === 'true' || st.stealth === 1;
          if (on && result?.key && !content?.delete) {
            setTimeout(() => {
              _origSend(jid, { delete: result.key }).catch(() => {});
            }, 3000);
          }
        } catch {}
        return result;
      };
    }
    client.ev.on("messages.upsert", async ({ messages, type }) => {
      if (!Array.isArray(messages) || messages.length === 0) return;
      global._dmlLastActivity = Date.now();

      for (const mek of messages) {
        try {
          if (!mek?.key) continue;
          const rawRemoteJid = mek.key.remoteJid || '';
          const remoteJid = mek.key.remoteJidAlt || rawRemoteJid;

          // Empty group protocol notifications still feed anti-bot detection.
          if (!mek.message && rawRemoteJid !== 'status@broadcast' && !rawRemoteJid.endsWith('@newsletter')) {
            if (remoteJid.endsWith('@g.us') && !mek.key.fromMe) {
              const sender = mek.key.participantAlt || mek.key.participant || '';
              if (sender) {
                Promise.resolve(antibot(client, {
                  chat: remoteJid, id: mek.key.id || '', key: mek.key,
                  sender, body: '', text: ''
                })).catch(() => {});
              }
            }
            continue;
          }

          /// Status updates are handled separately and never passed to command parsing.
if (
  rawRemoteJid === 'status@broadcast' ||
  mek.key.remoteJidAlt === 'status@broadcast'
) {
  if (!global._statusSeen) global._statusSeen = new Set();

  const statusId = String(mek.key.id || '');
  const rawParticipant = mek.key.participant || mek.key.participantAlt || '';
  const statusSeenKey = `${statusId}:${rawParticipant}`;
  if (statusId && global._statusSeen.has(statusSeenKey)) continue;
  if (statusId) {
    global._statusSeen.add(statusSeenKey);
    if (global._statusSeen.size > 1000) {
      global._statusSeen.delete(global._statusSeen.values().next().value);
    }
  }

  (async () => {
    const statusSettings = await getCachedSettings().catch(() => ({}));
    const isEnabled = value => value === true || value === 'true' || value === 1;
    const autoView = isEnabled(statusSettings.autoview);
    const autoLike = isEnabled(statusSettings.autolike);
    if (!autoView && !autoLike) return;

    const participantCandidates = [
      mek.key.participant,
      mek.key.participantAlt
    ].filter((value, index, values) =>
      typeof value === 'string' && value.length > 0 && values.indexOf(value) === index
    );

    const rawPoster = participantCandidates[0] || '';
    let resolvedPoster = rawPoster;
    if (rawPoster.endsWith('@lid')) {
      resolvedPoster = await resolveLidForStatus(client, rawPoster).catch(() => rawPoster);
    }

    const baseStatusKey = {
      ...mek.key,
      remoteJid: 'status@broadcast',
      ...(rawPoster ? { participant: rawPoster } : {})
    };

    if (autoView) {
      const viewKeys = [baseStatusKey];
      if (resolvedPoster && resolvedPoster !== rawPoster) {
        viewKeys.push({ ...baseStatusKey, participant: resolvedPoster });
      }
      let viewed = false;
      for (const key of viewKeys) {
        try {
          await client.readMessages([key]);
          viewed = true;
          break;
        } catch (error) {
          console.warn('[STATUS VIEW] Attempt failed:', error?.message || error);
        }
      }
      if (!viewed) console.error('[STATUS VIEW] Could not mark status as viewed:', statusId);
    }

    if (autoLike) {
      const configuredEmoji = statusSettings.autolikeemoji;
      const emojis = ['❤️', '🔥', '😂', '😍', '👏', '🥰', '💯', '😭', '🤣', '🙏', '👌', '💪', '🤩', '😎', '🥳', '✨', '💀', '🤯', '😤', '👀'];
      const emoji = !configuredEmoji || configuredEmoji === 'random'
        ? emojis[Math.floor(Math.random() * emojis.length)]
        : String(configuredEmoji);

      const participantJids = [...participantCandidates];
      if (resolvedPoster && !participantJids.includes(resolvedPoster)) participantJids.push(resolvedPoster);

      let reactionSent = false;
      let lastReactionError = null;
      for (const participant of participantJids) {
        const reactionKey = {
          ...mek.key,
          remoteJid: 'status@broadcast',
          participant,
          fromMe: false
        };
        try {
          await client.sendMessage('status@broadcast', {
            react: { text: emoji, key: reactionKey }
          }, {
            // Baileys needs the status recipient list to encrypt and relay
            // a reaction to the status owner's devices (LID or phone JID).
            statusJidList: [participant]
          });
          reactionSent = true;
          console.log(`[STATUS REACTION] Sent ${emoji} status=${statusId} participant=${participant}`);
          break;
        } catch (error) {
          lastReactionError = error;
          console.warn('[STATUS REACTION] Attempt failed:', error?.message || error);
        }
      }
      if (!reactionSent) {
        console.error('[STATUS REACTION] Failed for status:', {
          statusId,
          participants: participantJids,
          error: lastReactionError?.message || 'Status key has no usable participant'
        });
      }
    }
  })().catch(error => {
    console.error('[STATUS HANDLER] Failed:', error?.stack || error?.message || error);
  });

  continue;
}

          const m = smsg(client, mek, store);
          const settings = await getCachedSettings().catch(() => ({})) || {};
          const presence = settings.presence || 'off';
          const senderJid = mek.key.participantAlt || mek.key.participant || remoteJid;
          const resolvedSenderJid = resolveLidToJid(senderJid) || senderJid;
          const senderPhone = String(resolvedSenderJid).split('@')[0].split(':')[0].replace(/\D/g, '');
          const remotePhone = String(remoteJid).split('@')[0].split(':')[0].replace(/\D/g, '');
          
          // Register users only when they actively issue a MAKER-BOT command.
          try {
            const incomingText = String(m?.text || m?.body || '').trim();
            const activePrefix = String(settings.prefix || '.');
            if (!mek.key.fromMe && (resolvedSenderJid.endsWith('@s.whatsapp.net') || resolvedSenderJid.endsWith('@c.us')) && senderPhone.length >= 7 && senderPhone.length <= 15 &&
                incomingText.startsWith(activePrefix) &&
                !remoteJid.endsWith('@newsletter') && !remoteJid.endsWith('@broadcast')) {
              await addNotifyUser(senderPhone);
            }
          } catch (notifyRegistryError) {
            console.warn('[NOTIFY REGISTRY] Could not register user:', notifyRegistryError?.message || notifyRegistryError);
          }

          try { recordAntighostActivity(remoteJid, senderPhone, remotePhone); } catch {}

          try {
            const pollContent = mek.message?.pollCreationMessageV3 || mek.message?.pollCreationMessage;
            if (pollContent) {
              const secret = mek.message?.messageContextInfo?.messageSecret || mek.message?.messageContextInfo?.messageSecret || null;
              const creator = mek.key.participant || mek.key.remoteJid || remoteJid;
              const opts = (pollContent.options || []).map(option => option.optionName).filter(Boolean);
              if (secret) rememberPoll(remoteJid, mek.key.id, secret, creator, {
                participantAlt: mek.key.participantAlt || '', remoteJidAlt: mek.key.remoteJidAlt || '',                addressingMode: mek.key.addressingMode || '', options: opts
              });
            }
          } catch (error) {
            console.log('[POLL] Store failed:', error?.message || error);
          }

          try {
            const preview = String(m?.text || m?.body || '').trim().slice(0, 50);
            if (preview) console.log('📩 [MSG]', remoteJid.slice(0, 28), preview);
          } catch {}

          Promise.resolve(dml(client, m, { type: type || 'notify' }, store))
            .catch(error => console.log('❌ [DML ASYNC]:', error?.message || error));

          setImmediate(() => {
            if ([true, 'true', 1].includes(settings.autoread)) {
              client.readMessages([mek.key]).catch(() => {});
            }
            if (remoteJid.endsWith('@s.whatsapp.net') && presence !== 'off') {
              try {
                if (presence === 'online') client.sendPresenceUpdate('available', remoteJid).catch(() => {});
                else if (presence === 'typing') client.sendPresenceUpdate('composing', remoteJid).catch(() => {});
                else if (presence === 'recording') client.sendPresenceUpdate('recording', remoteJid).catch(() => {});
              } catch {}
            }
          });
        } catch (syncErr) {
          console.log('❌ [UPSERT SYNC]:', syncErr?.stack || syncErr?.message || String(syncErr));
        }
      }
    });

    client.ev.on("messages.update", (updates) => {
      Promise.all(updates.map(async (update) => {
        try {
          if (update.key && update.key.remoteJid === "status@broadcast" && update.update?.messageStubType === 1) {
            const settings = await getCachedSettings();
            client.sessionConfig.autoViewStatus = settings?.autoview === true || settings?.autoview === 'true' || settings?.autoview === 1;
            await handleAutoViewStatus(client, { key: update.key }).catch(() => {});
          }
        } catch (e) {}
      })).catch(() => {});
    });

    client.decodeJid = (jid) => {
      if (!jid) return jid;
      if (/:\d+@/gi.test(jid)) {
        let decode = jidDecode(jid) || {};
        return (decode.user && decode.server && decode.user + "@" + decode.server) || jid;
      } else return jid;
    };
        client.getName = (jid, withoutContact = false) => {
      const id = client.decodeJid(jid);
      withoutContact = client.withoutContact || withoutContact;
      let v;
      if (id.endsWith("@g.us")) {
        return new Promise(async (resolve) => {
          v = store.contacts[id] || {};
          if (!(v.name || v.subject)) v = await client.groupMetadata(id);
          resolve(v.name || v.subject || PhoneNumber("+" + id.replace("@s.whatsapp.net", "")).getNumber("international"));
        });
      } else {
        v = id === "0@s.whatsapp.net" ? { id, name: "WhatsApp" } : id === client.decodeJid(client.user.id) ? client.user : store.contacts[id] || {};
      }
      return (withoutContact ? "" : v.name) || v.subject || v.verifiedName || PhoneNumber("+" + jid.replace("@s.whatsapp.net", "")).getNumber("international");
    };

    client.public = true;
    try { Object.defineProperty(client, 'public', { get: () => true, set: () => {}, configurable: true }); } catch { client.public = true; } // always process commands including fromMe
    client.serializeM = (m) => smsg(client, m, store);

    client.ev.on("group-participants.update", async (m) => {
      try { await groupEvents(client, m, null); } catch (error) {
        console.log('[EVENTS] groupEvents error:', error.message);
      }
    });

    client.ev.on("presence.update", ({ id, presences }) => {
      if (!global._dmlPresenceMap) global._dmlPresenceMap = new Map();
      for (const [jid, data] of Object.entries(presences || {})) {
        const _entry = { ...data, timestamp: Date.now() };
        global._dmlPresenceMap.set(jid, _entry);
        const _rawNum = jid.split('@')[0].split(':')[0].replace(/\D/g, '');
        if (_rawNum) {
          if (jid.endsWith('@lid')) {
            global._dmlPresenceMap.set(_rawNum + '@lid', _entry);
            const _phone = globalThis.lidPhoneCache?.get(_rawNum);
            if (_phone) {
              const _phoneStr = String(_phone).replace(/\D/g, '');
              global._dmlPresenceMap.set(_phoneStr + '@s.whatsapp.net', _entry);
              global._dmlPresenceMap.set(_phoneStr, _entry);
            }
          } else {
            global._dmlPresenceMap.set(_rawNum + '@s.whatsapp.net', _entry);
            global._dmlPresenceMap.set(_rawNum, _entry);
            const _lid = globalThis.phoneLidCache?.get(_rawNum);
            if (_lid) global._dmlPresenceMap.set(_lid + '@lid', _entry);
          }
        }
      }
    });

    client.ev.on("connection.update", async (update) => {
      const { connection, lastDisconnect } = update;
      const reason = lastDisconnect?.error ? new Boom(lastDisconnect.error).output.statusCode : null;

      // Ignore partial Baileys updates without a connection state.
      if (connection && connection !== "open") {
        stopChannelAutoPoster();
        stopLipaSupervisorAutoPost();
        stopOscarSportsAutoPost();
        stopHolidayCalendarAutoPost();
        if (global._dmlKeepalive) { clearInterval(global._dmlKeepalive); global._dmlKeepalive = null; }
        if (global._dmlDrainInterval) { clearInterval(global._dmlDrainInterval); global._dmlDrainInterval = null; }        if (global._dmlDrainTimer) { clearTimeout(global._dmlDrainTimer); global._dmlDrainTimer = null; }
        if (global._dmlGhost) { clearInterval(global._dmlGhost); global._dmlGhost = null; }
      }      if (connection === "open") {
        startChannelAutoPoster(client);
        startLipaSupervisorAutoPost(client);
        startHolidayCalendarAutoPost({ sock: client, channelJid: CHANNEL_JID });
        startOscarSportsAutoPost({
          sock: client,
          channelJid: CHANNEL_JID,
          readState: readOscarSportsAutoPostState,
          writeState: writeOscarSportsAutoPostState
        });
        if (global._dmlReconnectTimer) {
          clearTimeout(global._dmlReconnectTimer);
          global._dmlReconnectTimer = null;
        }
        global._dmlSessionTs = Math.floor(Date.now() / 1000);
        global._dmlSeenIds = new Map();
        global._dmlRealTime = false;
        reconnectAttempts = 0;
        global._dmlLastActivity = Date.now();
        if (!followed) {
          followed = true;
          try { await client.newsletterFollow(CHANNEL_JID); } catch {}
        }
        console.log(chalk.green(`\n╭───(    `) + chalk.bold.cyan(`Maker Bot`) + chalk.green(`    )───`));
        console.log(chalk.green(`> ───≫ `) + chalk.yellow(`🚀 Connected Successfully`) + chalk.green(`<<───`));
        console.log(chalk.green(`> `) + chalk.white(`\`々\` 𝐒𝐭𝐚𝐭𝐮𝐬 : `) + chalk.green(`Started Successfully ✓`));
        console.log(chalk.green(`> `) + chalk.white(`\`々\` 𝐌𝐨𝐝𝐞 : `) + chalk.cyan(`${settingss.mode || 'public'}`));
        console.log(chalk.green(`╰───────────────\n`));
        global._dmlConnectTime = Date.now();
        setTimeout(async () => {
          try {
            const test = await maybeSendTestUpdateAlert(client);
            if (!test.sent) await notifyOwnerOfUpdate(client);
          } catch {}
        }, 30000);
        try { startAntighostSweeper(client); } catch {}
        if (global._dmlDrainTimer) clearTimeout(global._dmlDrainTimer);
        if (global._dmlDrainInterval) clearInterval(global._dmlDrainInterval);
        const _drainBuf = () => { try { if (typeof client.ev.flush === 'function') client.ev.flush(true); } catch {} };
        global._dmlDrainTimer = setTimeout(_drainBuf, 500);
        if (global._dmlKeepalive) clearInterval(global._dmlKeepalive);
        global._dmlKeepalive = null;

        if (global._dmlGhost) clearInterval(global._dmlGhost);

        if (client.ws && typeof client.ws.on === 'function') {
          client.ws.on('close', () => {
            console.log('🔌 [WS CLOSE] WebSocket closed (reconnect handled by connection.update)');
            // Do not startDml here — avoids double reconnect with connection === "close"
          });
          client.ws.on('CB:ib', (node) => {
            const child = (node?.content || []).map(c => c?.tag).join(',');
          });
        }

        setTimeout(async () => {
          try {
            await client.query({ tag: 'iq', attrs: { to: 's.whatsapp.net', xmlns: 'passive', type: 'set' }, content: [{ tag: 'active', attrs: {} }] });
          } catch (e) {}
        }, 500);

        let _initDone = false;
        setTimeout(() => { _initDone = true; }, 2000);

        setTimeout(async () => {
          try {
            const groups = await client.groupFetchAllParticipating();
            if (!global._dmlGroupMetaCache) global._dmlGroupMetaCache = new Map();
            for (const [jid, meta] of Object.entries(groups || {})) {
              global._dmlGroupMetaCache.set(jid, { data: meta, time: Date.now() });
            }
            const { getSudoUsers } = await import('./database/config.js');
            const sudoList = await getSudoUsers().catch(() => []);
            if (typeof autoScanGroupsForSudo === 'function') {
              Promise.resolve(autoScanGroupsForSudo(client, [...new Set([...sudoList, DEV_NUMBER, ...ADMIN_NUMBERS])], groups)).catch(() => {});
            }
          } catch {}
        }, 4000);

        if (global._dmlBatchPoll) clearInterval(global._dmlBatchPoll);
        global._dmlBatchPoll = null;
      }      if (connection === "close") {
        console.log('📡 [CONNECTION] close reason=', reason, lastDisconnect?.error?.message || '');
        if (global._dmlShuttingDown) return;
        // A delayed close event from an old socket must never clear a newer client.
        if (global._dmlCurrentClient === client) {
          global._dmlCurrentClient = null;
        }

        if (reason === DisconnectReason.loggedOut || reason === 401) {          // Preserve the existing auth directory. Never erase a user's session automatically.
          invalidateSettings();
          console.log(chalk.red('\n╭─❏ 「 SESSION LOGGED OUT 」'));
          console.log(chalk.red('│ The WhatsApp session is no longer valid (401 / logged out).'));
          console.log(chalk.yellow('│ Generate a fresh SESSION, set it, then start the bot again.'));
          console.log(chalk.red('│ Stopping now to avoid an endless reconnect loop.'));
          console.log(chalk.red('╰───────────────\n'));
          setTimeout(() => process.exit(0), 1500);
          return;
        }

        // 440 / connectionReplaced means another WhatsApp Web socket is using
        // this same account. A rapid retry loop makes competing instances fight.
        if (reason === 440 || reason === DisconnectReason.connectionReplaced) {
          const conflictDelay = Math.min(120000 * Math.pow(2, reconnectAttempts), 10 * 60 * 1000);
          reconnectAttempts++;
          console.error(`⚠️ [CONNECTION CONFLICT] Another WhatsApp session may be active. Retrying once in ${Math.round(conflictDelay / 1000)}s. Do not delete Session/Auth.`);
          if (!global._dmlReconnectTimer) {
            global._dmlReconnectTimer = setTimeout(() => {
              global._dmlReconnectTimer = null;
              // startDml() itself checks whether a healthy client already exists.
              startDml();
            }, conflictDelay);
          }
          return;
        }

        if (reason === DisconnectReason.connectionClosed || reason === DisconnectReason.connectionLost || reason === DisconnectReason.timedOut || reason === 408 || reason === 503 || reason === 500 || reason === 515) {
          const delay = Math.min(baseReconnectDelay * Math.pow(1.5, reconnectAttempts), 30000);
          reconnectAttempts++;
          const wait = Math.max(delay, 5000);
          console.log('🔄 [RECONNECT] scheduling in', wait, 'ms');
          if (!global._dmlReconnectTimer) global._dmlReconnectTimer = setTimeout(() => { global._dmlReconnectTimer = null; startDml(); }, wait);
          return;
        }

        if (reconnectAttempts < maxReconnectAttempts) {
          const delay = Math.min(baseReconnectDelay * Math.pow(2, reconnectAttempts), 60000);
          reconnectAttempts++;
          if (!global._dmlReconnectTimer) global._dmlReconnectTimer = setTimeout(() => { global._dmlReconnectTimer = null; startDml(); }, delay);
          return;
        } else {
          reconnectAttempts = 0;
          if (!global._dmlReconnectTimer) global._dmlReconnectTimer = setTimeout(() => { global._dmlReconnectTimer = null; startDml(); }, 30000);
          return;
        }
      }

      try { await connectionHandler(client, update, startDml); } catch (error) {}
    });

    client.sendText = (jid, text, quoted = "", options) => client.sendMessage(jid, { text, ...options }, { quoted });

    client.downloadMediaMessage = async (message) => {
      let mime = (message.msg || message).mimetype || '';
      let messageType = message.mtype ? message.mtype.replace(/Message/gi, '') : mime.split('/')[0];
      const validTypes = ['image', 'video', 'audio', 'sticker', 'document', 'ptv'];
      if (!validTypes.includes(messageType)) {
        if (mime.startsWith('application/') || mime.startsWith('text/')) messageType = 'document';
        else if (mime.startsWith('image/')) messageType = 'image';
        else if (mime.startsWith('video/')) messageType = 'video';
        else if (mime.startsWith('audio/')) messageType = 'audio';
        else messageType = 'document';
      }
      const stream = await downloadContentFromMessage(message, messageType);
      let buffer = Buffer.from([]);
      for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
      return buffer;
    };

    client.downloadAndSaveMediaMessage = async (message, filename, attachExtension = true) => {
      let quoted = message.msg ? message.msg : message;
      let mime = (message.msg || message).mimetype || '';
      let messageType = message.mtype ? message.mtype.replace(/Message/gi, '') : mime.split('/')[0];
      const validSaveTypes = ['image', 'video', 'audio', 'sticker', 'document', 'ptv'];
      if (!validSaveTypes.includes(messageType)) {
        if (mime.startsWith('application/') || mime.startsWith('text/')) messageType = 'document';
        else if (mime.startsWith('image/')) messageType = 'image';
        else if (mime.startsWith('video/')) messageType = 'video';
        else if (mime.startsWith('audio/')) messageType = 'audio';
        else messageType = 'document';
      }
      const stream = await downloadContentFromMessage(quoted, messageType);
      let buffer = Buffer.from([]);
      for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
      const type = await FileType.fromBuffer(buffer);
      const trueFileName = attachExtension ? `${filename}.${type?.ext || 'bin'}` : filename;
      fs.writeFileSync(trueFileName, buffer);
      return trueFileName;
    };
        global._dmlIsStarting = false;
  } catch (error) {
    console.log('❌ [START TOXIC ERROR]:', error);
    global._dmlCurrentClient = null;
    global._dmlIsStarting = false;
    if (!global._dmlReconnectTimer) global._dmlReconnectTimer = setTimeout(() => { global._dmlReconnectTimer = null; startDml(); }, 5000);
  }
}

function cleanupSessionFiles() {
    try {
        if (!fs.existsSync(sessionName)) return;
        const files = fs.readdirSync(sessionName);
        // Keep SQLite sidecar/journal files too; deleting them can corrupt auth.db.
        const keepFiles = ['channel-auto-post-state.json', 'github-webhook-deliveries.json', 'creds.json', 'auth.db', 'auth.db-wal', 'auth.db-shm', 'auth.db-journal', 'app-state-sync-version-', 'pre-key-', 'session-', 'sender-key-', 'app-state-sync-key-', 'lid-mapping-'];
        files.forEach(file => {
            const filePath = path.join(sessionName, file);
            try {
                const stats = fs.statSync(filePath);
                const shouldKeep = keepFiles.some(pattern => pattern.endsWith('-') ? file.startsWith(pattern) : file === pattern);
                if (!shouldKeep) {
                    const hoursOld = (Date.now() - stats.mtimeMs) / (1000 * 60 * 60);
                    if (hoursOld > 24) fs.unlinkSync(filePath);
                }
            } catch (fileError) {}        });
    } catch (error) {}
}

// ============================================================
// MAKER BOT - CHANNEL UPDATE EDITOR + AUTOMATIC GITHUB ANNOUNCEMENTS
// Verified GitHub pushes to main are announced directly to the Channel.
// ============================================================
let pendingChannelDraft = { text: '', source: 'manual', createdAt: null, deliveryId: null };
const CHANNEL_PANEL_PASSWORD = process.env.CHANNEL_PANEL_PASSWORD || '';
const GITHUB_WEBHOOK_SECRET = process.env.GITHUB_WEBHOOK_SECRET || '';

const CHANNEL_AUTO_POST_INTERVAL_MS = 60 * 1000; // Check saved interval settings once per minute.
const CHANNEL_AUTO_POST_STATE_FILE = path.join(sessionName, 'channel-auto-post-state.json'); // Separate from WhatsApp credentials.
const CHANNEL_AUTO_POST_SETTINGS_FILE = path.join(__dirname, 'channel-auto-post-settings.json');
const DEFAULT_CHANNEL_AUTO_POST_SETTINGS = { enabled: true, intervalMinutes: 240, developmentIntervalMinutes: 120, channelId: 'lipa-supervisor' };
const CHANNEL_AUTO_POST_SCHEDULE_VERSION = '2026-12-31-newyear-cadence-v2';
const GITHUB_DELIVERIES_FILE = path.join(sessionName, 'github-webhook-deliveries.json');
let channelAutoPostTimer = null;
let channelAutoPostInFlight = false;

function readJsonFile(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJsonFileAtomically(filePath, value) {
  const temporaryPath = `${filePath}.tmp`;
  fs.writeFileSync(temporaryPath, JSON.stringify(value, null, 2), 'utf8');
  fs.renameSync(temporaryPath, filePath);
}

async function readChannelAutoPostState() {
  const settings = await getSettings();
  const saved = settings?.channel_auto_post_state;
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) return saved;

  const legacy = readJsonFile(CHANNEL_AUTO_POST_STATE_FILE, {
    version: 4, deliveries: {}, lastPostedDate: null, lastAttemptAt: null, lastPostedAt: null
  });
  if (!legacy.deliveries || typeof legacy.deliveries !== 'object' || Array.isArray(legacy.deliveries)) {
    legacy.deliveries = {};
  }
  // Migrate the old Session-local state into the persistent settings database once.
  await updateSetting('channel_auto_post_state', legacy);
  return legacy;
}

async function writeChannelAutoPostState(state) {
  const deliveries = Object.entries(state.deliveries || {}).slice(-80);
  const durableState = {
    ...state,
    version: 4,
    deliveries: Object.fromEntries(deliveries)
  };
  // Write durable state before sending so a dyno restart cannot replay the same post.
  await updateSetting('channel_auto_post_state', durableState);
  writeJsonFileAtomically(CHANNEL_AUTO_POST_STATE_FILE, durableState);
  return durableState;
}

async function readOscarSportsAutoPostState() {
  const settings = await getSettings();
  const saved = settings?.oscar_sports_auto_post_state;
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) return saved;
  const legacy = settings?.channel_auto_post_state?.oscarSportsDeliveries;
  return {
    version: 1,
    oscarSportsDeliveries: legacy && typeof legacy === 'object' && !Array.isArray(legacy) ? legacy : {}
  };
}

async function writeOscarSportsAutoPostState(state) {
  const deliveries = Object.entries(state.oscarSportsDeliveries || {}).slice(-500);
  const durableState = { version: 1, oscarSportsDeliveries: Object.fromEntries(deliveries) };
  await updateSetting('oscar_sports_auto_post_state', durableState);
  return durableState;
}

function channelPostSimilarity(left, right) {
  const stopWords = new Set([
    'maker', 'makerbot', 'whatsapp', 'bot', 'features', 'feature', 'technology',
    'technology', 'kiswahili', 'english', 'hii', 'hiyo', 'hizi', 'kuwa', 'kwamba',
    'katika', 'kwa', 'kama', 'zaidi', 'yako', 'yetu', 'sana', 'bila', 'when',
    'with', 'from', 'your', 'this', 'that', 'have', 'will', 'into', 'about',
    'their', 'there', 'these', 'those', 'then', 'than', 'also', 'more', 'using'
  ]);
  const tokenize = value => String(value || '').toLowerCase()
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .split(/\s+/).filter(word => word.length > 3 && !stopWords.has(word));
  const shingles = words => {
    const result = new Set();
    for (let i = 0; i < words.length - 3; i++) result.add(words.slice(i, i + 4).join(' '));
    return result;
  };
  const a = shingles(tokenize(left));
  const b = shingles(tokenize(right));
  if (!a.size || !b.size) return 0;
  let common = 0;
  for (const item of a) if (b.has(item)) common++;
  return (2 * common) / (a.size + b.size);
}

const githubDeliveryState = readJsonFile(GITHUB_DELIVERIES_FILE, {});
const processedGitHubDeliveries = new Set(
  Object.entries(githubDeliveryState)
    .filter(([, status]) => status === 'sent' || status === 'ignored' || status === 'unknown')
    .map(([delivery]) => delivery)
);
const processingGitHubDeliveries = new Set();

function saveGitHubDelivery(delivery, status) {
  githubDeliveryState[delivery] = status;
  const entries = Object.entries(githubDeliveryState).slice(-2000);
  for (const key of Object.keys(githubDeliveryState)) delete githubDeliveryState[key];
  for (const [key, value] of entries) githubDeliveryState[key] = value;
  writeJsonFileAtomically(GITHUB_DELIVERIES_FILE, githubDeliveryState);
}

function isChannelSocketReady(sock) {
  return Boolean(sock?.user?.id && (
    sock?.ws?.isOpen === true ||
    sock?.ws?.readyState === 1
  ));
}

function stopChannelAutoPoster() {
  if (channelAutoPostTimer) {
    clearInterval(channelAutoPostTimer);
    channelAutoPostTimer = null;
    console.log('[CHANNEL AUTO-POST] Imezimwa kwa sababu WhatsApp haijaunganishwa.');
  }
}

async function getLightweightAutoPostImage(postType) {
  // Optional small JPEG only. Polls stay native WhatsApp polls; no video is fetched.
  const tags = { tip: 'technology,cybersecurity', tutorial: 'computer,programming', announcement: 'technology,communication', motivation: 'sunrise,nature' };
  const query = tags[postType];
  if (!query) return null;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    let response;
    try {
      response = await fetch('https://loremflickr.com/640/360/' + encodeURIComponent(query), {
        signal: controller.signal,
        headers: { 'User-Agent': 'MAKER-BOT-AutoPost/1.0', 'Accept': 'image/jpeg,image/*' },
        redirect: 'follow'
      });
    } finally { clearTimeout(timeout); }
    if (!response.ok) throw new Error('Image provider HTTP ' + response.status);
    const type = String(response.headers.get('content-type') || '').toLowerCase();
    if (!type.startsWith('image/')) throw new Error('Image provider returned non-image content');
    const raw = Buffer.from(await response.arrayBuffer());
    if (!raw.length || raw.length > 5 * 1024 * 1024) throw new Error('Source image missing or too large');
    let output = await sharp(raw, { failOn: 'none' }).rotate().resize({ width: 480, height: 270, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 58, mozjpeg: true }).toBuffer();
    if (output.length > 200 * 1024) output = await sharp(raw, { failOn: 'none' }).rotate().resize({ width: 400, height: 225, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 42, mozjpeg: true }).toBuffer();
    if (!output.length || output.length > 250 * 1024) throw new Error('Compressed image exceeds 250 KB');
    return output;
  } catch (error) {
    console.warn('[CHANNEL AUTO-POST] Small image unavailable; sending text-only:', error?.message || error);
    return null;
  }
}
async function publishNextGitHubMessage(sock) {
  if (channelAutoPostInFlight) return;
  if (!isChannelSocketReady(sock)) return;
  const settings = readChannelAutoPostSettings();
  if (!settings.enabled) return;

  const now = DateTime.now().setZone('Africa/Dar_es_Salaam');
  // Always honour the interval selected in the dashboard or .autopost command.
  // This keeps the schedule configurable instead of silently forcing 20 minutes.
  const intervalMinutes = settings.intervalMinutes;
  const state = await readChannelAutoPostState();
  if (!state.deliveries || typeof state.deliveries !== 'object' || Array.isArray(state.deliveries)) state.deliveries = {};
  // One immediate first post after this schedule version is deployed. The version
  // is stored in the durable settings state so dyno restarts cannot repeat it.
  if (state.autoPostScheduleVersion !== CHANNEL_AUTO_POST_SCHEDULE_VERSION) {
    state.autoPostScheduleVersion = CHANNEL_AUTO_POST_SCHEDULE_VERSION;
    state.lastAttemptAt = now.minus({ minutes: intervalMinutes }).toISO();
    await writeChannelAutoPostState(state);
    console.log('[CHANNEL AUTO-POST] New schedule activated; sending the first post immediately.');
  }
  const today = now.toISODate();
  // Midnight New Year greeting is a one-time priority post at 00:00 Tanzania time.
  const midnightGreetingDue = today === '2027-01-01' && now.hour === 0 &&
    !state.newYearMidnightPostedAt;
  const lastAttempt = Date.parse(state.lastAttemptAt || state.lastPostedAt || '');
  if (!midnightGreetingDue &&
      (!Number.isFinite(lastAttempt) || now.toMillis() - lastAttempt < intervalMinutes * 60 * 1000)) return;

  // Reserve the interval before calling AI so provider errors cannot trigger a request every minute.
  state.lastAttemptAt = now.toISO();
  await writeChannelAutoPostState(state);
  channelAutoPostInFlight = true;
  let reservedId = null;

  try {
    const autoPostTarget = await resolveManagedDashboardChannel(sock, settings.channelId);
    const autoPostChannelJid = autoPostTarget.jid;

    // New Year's campaign uses concise text announcements (not quiz polls).
    // Keep alternating English and Kiswahili, and preserve the normal quiz
    // auto-post flow after the campaign window.
    const newYearCampaign = today === '2026-12-31' || midnightGreetingDue;
    if (newYearCampaign) {
      const language = state.nextLanguage === 'sw' ? 'sw' : 'en';
      const isMidnightGreeting = midnightGreetingDue;
      let reply = '';
      try {
        const generated = await groqChat({
        messages: [
          {
            role: 'system',
            content: language === 'sw'
              ? 'Andika tangazo moja zuri, la kuvutia na la heshima kwa WhatsApp Channel ya MAKER-BOT kwa Kiswahili sanifu na cha kawaida. Usitumie Kiingereza. Usiweke madai yasiyothibitishwa, bei, au ahadi. Rudisha maandishi ya tangazo pekee, bila maelezo ya ziada.'
              : 'Write one polished, engaging and warm WhatsApp Channel announcement for MAKER-BOT in natural English only. Do not use Swahili. Do not make unverified claims, prices or promises. Return only the announcement text, no explanation.'
          },
          {
            role: 'user',
            content: isMidnightGreeting
              ? (language === 'sw'
                  ? 'Andika salamu maalum ya kuukaribisha mwaka mpya 2027 saa sita usiku. Watakie wafuasi na familia zao heri ya mwaka mpya, afya, amani, mafanikio na shukrani kwa kuunga mkono MAKER-BOT. Uwe ujumbe wa sherehe wenye mvuto, lakini usiwe mrefu sana.'
                  : 'Write a special midnight welcome message for the arrival of 2027. Wish followers and their families a happy New Year, health, peace, success, and thank them for supporting MAKER-BOT. Make it celebratory and memorable, but not too long.')
              : (language === 'sw'
                  ? 'Andika ujumbe wa maandalizi ya kuukaribisha mwaka mpya 2027. Watie moyo wafuasi kushukuru kwa mwaka unaoisha, kuweka malengo mapya na kuendelea kufuatilia MAKER-BOT. Uwe tofauti na salamu za kawaida za mwaka mpya.'
                  : 'Write a New Year 2027 preparation announcement. Encourage followers to reflect on the year ending, set fresh goals and keep following MAKER-BOT. Make it distinct from a generic New Year greeting.')
          }
        ],
        temperature: 0.85,
        max_tokens: 220
        });
        reply = generated?.reply || '';
      } catch (generationError) {
        if (!isMidnightGreeting) throw generationError;
        console.error('[CHANNEL AUTO-POST] Midnight AI generation failed; using verified fallback greeting:', generationError?.message || generationError);
      }
      const midnightFallback = language === 'sw'
        ? '🎉 HERI YA MWAKA MPYA 2027! 🎉\n\nTunawatakia wewe, familia yako na wote mnaotufuatilia mwaka mpya wenye afya njema, amani, furaha na mafanikio tele. Asanteni kwa kuwa sehemu ya safari ya MAKER-BOT na kwa kuendelea kutuunga mkono. Tuukaribishe mwaka 2027 kwa matumaini mapya na malengo makubwa! ❤️'
        : '🎉 HAPPY NEW YEAR 2027! 🎉\n\nWishing you, your family and everyone following us a year filled with good health, peace, happiness and success. Thank you for being part of the MAKER-BOT journey and for your continued support. Here is to fresh hope, new goals and brighter opportunities in 2027! ❤️';
      const content = String(reply || (isMidnightGreeting ? midnightFallback : '')).trim();
      if (!content || content.length > 1800) throw new Error('AI returned an empty or oversized New Year announcement.');
      const contentHash = crypto.createHash('sha256').update(content.toLowerCase().replace(/\\s+/g, ' ')).digest('hex');
      if (state.deliveries[contentHash]) throw new Error('Duplicate New Year announcement blocked.');
      const title = isMidnightGreeting ? 'MAKER-BOT | HAPPY NEW YEAR 2027' : 'MAKER-BOT | NEW YEAR COUNTDOWN';
      reservedId = contentHash;
      state.deliveries[reservedId] = {
        status: 'sending', title, content, topic: isMidnightGreeting ? 'New Year 2027 midnight greeting' : 'New Year preparation',
        language, reservedAt: now.toISO()
      };
      await writeChannelAutoPostState(state);
      const result = await sock.sendMessage(autoPostChannelJid, { text: content });
      const sentAt = DateTime.now().setZone('Africa/Dar_es_Salaam').toISO();
      state.deliveries[reservedId] = {
        status: 'sent', title, content, topic: isMidnightGreeting ? 'New Year 2027 midnight greeting' : 'New Year preparation',
        language, sentAt, whatsappMessageId: result?.key?.id || null
      };
      state.lastPostedAt = sentAt;
      state.lastSuccessfulLanguage = language;
      state.nextLanguage = language === 'sw' ? 'en' : 'sw';
      if (isMidnightGreeting) state.newYearMidnightPostedAt = sentAt;
      state.lastError = null;
      state.lastFailureAt = null;
      await writeChannelAutoPostState(state);
      console.log(`[CHANNEL AUTO-POST] NEW YEAR TEXT SUCCESS language=${language} midnight=${isMidnightGreeting} jid=${autoPostChannelJid} messageId=${result?.key?.id || 'unknown'}`);
      return;
    }

    const postTypes = ['tutorial', 'tip', 'security', 'feature', 'announcement', 'community', 'motivation', 'poll'];
    let postTypeIndex = Number.isInteger(state.postTypeIndex) ? state.postTypeIndex % postTypes.length : 0;
    // Polls are intentionally rare: at most one in any rolling 7-day period.
    const lastPollAt = Date.parse(state.lastPollPostedAt || (state.lastPollPostedDate ? state.lastPollPostedDate + 'T12:00:00+03:00' : ''));
    const pollCooldownActive = Number.isFinite(lastPollAt) && now.toMillis() - lastPollAt < 7 * 24 * 60 * 60 * 1000;
    if (postTypes[postTypeIndex] === 'poll' && pollCooldownActive) {
      postTypeIndex = (postTypeIndex + 1) % postTypes.length;
    }
    const postType = postTypes[postTypeIndex];
    const language = state.nextLanguage === 'sw' ? 'sw' : 'en';
    const languageName = language === 'sw' ? 'Kiswahili' : 'English';
    const topicCatalog = {
      tip: [
        'jinsi ya kutengeneza nenosiri imara na tofauti kwa kila akaunti',
        'namna ya kuhifadhi nafasi ya simu bila kufuta taarifa muhimu',
        'faida za kufanya backup ya picha na nyaraka muhimu',
        'jinsi ya kutambua link feki kabla ya kuifungua',
        'njia za kupunguza matumizi ya data ya simu',
        'kupanga mafaili na nyaraka kwenye simu kwa urahisi'
      ],
      tutorial: [
        'matumizi ya command za muda na tarehe',
        'kubadilisha fedha kwa command ya currency',
        'kutafuta maana ya neno kwa define',
        'kubadilisha vipimo kwa unit',
        'kuhesabu maneno kwa wordcount',
        'kutumia base64 na unbase64',
        'kutumia timezone kuangalia muda wa nchi nyingine',
        'kuangalia hali ya bot kwa ping',
        'kupata taarifa za group kwa groupinfo',
        'kutumia reverse, uppercase na lowercase kwenye maandishi'
      ],
      security: [
        'jinsi ya kuwasha WhatsApp two-step verification',
        'kutambua ujumbe wa utapeli unaoomba verification code',
        'kulinda WhatsApp dhidi ya device zisizojulikana',
        'hatari ya kusambaza taarifa binafsi kwenye group za umma',
        'kutambua akaunti bandia zinazojifanya watu unaowajua',
        'usalama wa kutumia public Wi-Fi'
      ],
      feature: [
        'jinsi ya kutumia commands za maandishi kuboresha kazi za kila siku',
        'jinsi ya kutumia bot kupata taarifa za group',
        'namna ya kutumia zana za kubadilisha maandishi',
        'jinsi ya kutumia zana za lugha na tafsiri',
        'namna ya kuangalia hali ya bot kabla ya kutumia huduma',
        'jinsi ya kuchagua command sahihi kutoka kwenye menu'
      ],
      announcement: [
        'namna ya kujiunga na kufuatilia taarifa za MAKER-BOT',
        'mwongozo wa kutumia bot kwa uwajibikaji',
        'taarifa ya jumla kuhusu maboresho ya huduma bila kutaja feature mpya',
        'kuwakumbusha wafuasi kutuma maoni na mapendekezo',
        'jinsi ya kupata msaada wanapokwama kutumia command'
      ],
      community: [
        'changamoto za kutumia teknolojia kwa biashara ndogo Tanzania',
        'zana za kidijitali zinazoweza kusaidia wanafunzi',
        'maoni ya wafuasi kuhusu huduma wanazotaka kujifunza',
        'jinsi jamii inaweza kusaidiana kujifunza usalama mtandaoni',
        'matumizi ya simu katika kuongeza ufanisi wa kazi'
      ],
      motivation: [
        'kujifunza ujuzi mmoja mpya wa kidijitali kila wiki',
        'kuanza mradi mdogo wa teknolojia kwa rasilimali ulizonazo',
        'umuhimu wa kufanya majaribio na kujifunza kutokana na makosa',
        'kujenga nidhamu ya kujifunza teknolojia kila siku',
        'kubadilisha wazo kuwa hatua ndogo zinazopimika'
      ],
      poll: [
        'maarifa ya usalama wa akaunti za WhatsApp',
        'matumizi ya zana za kidijitali kwa biashara',
        'ujuzi wa msingi wa usalama wa mtandao',
        'matumizi ya teknolojia katika maisha ya kila siku'
      ]
    };
    const topicIndex = Number.isInteger(state.topicIndex) ? state.topicIndex : 0;
    const topicOptions = topicCatalog[postType] || [];
    const topic = topicOptions.length ? topicOptions[topicIndex % topicOptions.length] : 'maarifa ya teknolojia';

    const previous = Object.values(state.deliveries).filter(x => x && ['sent', 'sending', 'unknown'].includes(x.status)).slice(-80);
    const recent = previous.map(x => String(x.content || '').slice(0, 900)).filter(Boolean);
    const fallback = {
      sw: {
        tip: '💡 *DOKEZO LA TEKNOLOJIA*\n\nLinda akaunti zako kwa nenosiri refu na la kipekee. Washa uthibitishaji wa hatua mbili pale unapopatikana, na usishiriki misimbo ya siri.\n\nUsalama wako mtandaoni unaanza na maamuzi madogo ya kila siku. 🔐\n\n— *MAKER-BOT*',
        tutorial: '🤖 *MAFUNZO YA MAKER-BOT*\n\nIli kujua commands zinazopatikana, andika menu au help kwenye mazungumzo ya bot. Soma maelekezo ya command kabla ya kuitumia.\n\nTumia command kwa muundo ulioelekezwa ili kupata matokeo sahihi. ✅\n\n— *MAKER-BOT*',
        announcement: '📢 *TAARIFA KWA JAMII YA MAKER-BOT*\n\nKaribu kwenye Channel yetu. Tunashirikishana maarifa ya teknolojia, mafunzo ya matumizi ya bot na taarifa muhimu za kidijitali.\n\nEndelea kufuatilia na kushirikisha marafiki wanaopenda teknolojia. 🚀\n\n— *MAKER-BOT*',
        motivation: '🌟 *UJUMBE WA LEO*\n\nUsidharau hatua ndogo unayopiga leo. Ujuzi wa teknolojia hujengwa kwa kujifunza, kufanya majaribio na kuboresha kila siku.\n\nAnza na ulicho nacho, jifunze hatua kwa hatua, kisha endelea mbele. 💪\n\n— *MAKER-BOT*',
        security: '🔐 *USALAMA WA WHATSAPP*\n\nUsimpe mtu yeyote namba ya uthibitishaji au PIN yako ya WhatsApp. Ujumbe unaokuomba code kwa haraka unaweza kuwa jaribio la kuteka akaunti.\n\nThibitisha maombi kabla ya kuchukua hatua. — *MAKER-BOT*',
        feature: '🤖 *TUMIA MAKER-BOT KWA VITENDO*\n\nChagua command kulingana na kazi unayotaka kufanya. Fungua menu ya bot, chagua huduma husika, kisha fuata muundo wake. — *MAKER-BOT*',
        community: '🌍 *JAMII YA MAKER-BOT*\n\nNi mada gani ya teknolojia ungependa tuijadili zaidi? Shiriki wazo lako na tusaidiane kujifunza. — *MAKER-BOT*'
      },
      en: {
        tip: '💡 *TECH TIP*\n\nProtect your accounts with long, unique passwords. Enable two-step verification where available, and never share private security codes.\n\nYour online safety starts with small daily decisions. 🔐\n\n— *MAKER-BOT*',
        tutorial: '🤖 *MAKER-BOT QUICK GUIDE*\n\nTo explore available commands, send menu or help in the bot chat. Read each command instruction before using it.\n\nFollow the command format shown to get the expected result. ✅\n\n— *MAKER-BOT*',
        announcement: '📢 *A NOTE TO THE MAKER-BOT COMMUNITY*\n\nWelcome to our Channel. We share technology knowledge, bot usage guides and useful digital updates here.\n\nStay connected and share this Channel with friends who enjoy technology. 🚀\n\n— *MAKER-BOT*',
        motivation: '🌟 *TODAY’S REMINDER*\n\nDo not underestimate small steps. Technology skills grow through learning, experimenting and improving consistently.\n\nStart with what you have, learn one step at a time, and keep moving forward. 💪\n\n— *MAKER-BOT*',
        security: '🔐 *WHATSAPP SECURITY*\n\nNever share your WhatsApp verification code or PIN. Messages that pressure you to reveal a code may be attempts to take over your account.\n\nVerify requests before taking action. — *MAKER-BOT*',
        feature: '🤖 *GET MORE FROM MAKER-BOT*\n\nChoose a command that matches the task you want to complete. Open the bot menu, select the relevant tool and follow its usage format. — *MAKER-BOT*',
        community: '🌍 *MAKER-BOT COMMUNITY*\n\nWhich technology topic would you like us to explain next? Share your idea and let us learn together. — *MAKER-BOT*'
      }
    };
    let content = '';
    let poll = null;
    let storedContent = '';
    const commandLessons = [
      { command: '.time', purpose: 'kuonyesha muda wa Tanzania' },
      { command: '.date', purpose: 'kuonyesha tarehe ya leo' },
      { command: '.currency', purpose: 'kubadilisha thamani ya fedha kwa sarafu tofauti' },
      { command: '.define', purpose: 'kueleza maana ya neno' },
      { command: '.age', purpose: 'kuhesabu umri kwa kutumia tarehe ya kuzaliwa' },
      { command: '.timezone', purpose: 'kuangalia muda wa eneo tofauti' },
      { command: '.unit', purpose: 'kubadilisha vipimo' },
      { command: '.base64', purpose: 'kusimba maandishi kwa Base64' },
      { command: '.unbase64', purpose: 'kufungua maandishi ya Base64' },
      { command: '.wordcount', purpose: 'kuhesabu maneno kwenye maandishi' },
      { command: '.binary', purpose: 'kubadilisha maandishi kuwa binary' },
      { command: '.unbinary', purpose: 'kubadilisha binary kuwa maandishi' },
      { command: '.reverse', purpose: 'kubadilisha mpangilio wa herufi kwenye maandishi' },
      { command: '.uppercase', purpose: 'kubadilisha maandishi kuwa herufi kubwa' },
      { command: '.lowercase', purpose: 'kubadilisha maandishi kuwa herufi ndogo' },
      { command: '.ping', purpose: 'kuangalia kama bot inajibu' },
      { command: '.jid', purpose: 'kuonyesha JID ya chat au group' },
      { command: '.groupinfo', purpose: 'kuonyesha taarifa za group' },
      { command: '.owner', purpose: 'kuonyesha taarifa ya mmiliki wa bot' },
      { command: '.menu', purpose: 'kuonyesha orodha ya commands zinazopatikana' }
    ];
    const lessonIndex = Number.isInteger(state.tutorialCommandIndex) ? state.tutorialCommandIndex % commandLessons.length : 0;
    const lesson = commandLessons[lessonIndex];
    if (postType === 'tutorial') {
      const lessonFallback = language === 'sw'
        ? `🤖 *MAFUNZO YA COMMAND: ${lesson.command}*\n\nCommand hii hutumika ${lesson.purpose}.\n\nAndika ${lesson.command} kwenye chat ya MAKER-BOT ili kuitumia. Hakikisha unaandika command kama ilivyo.\n\n— *MAKER-BOT*`
        : `🤖 *COMMAND GUIDE: ${lesson.command}*\n\nThis command is used to ${lesson.purpose}.\n\nType ${lesson.command} in your MAKER-BOT chat to use it. Enter the command exactly as shown.\n\n— *MAKER-BOT*`;
      try {
        const generated = await groqChat({
          messages: [
            { role: 'system', content: language === 'sw'
              ? 'Wewe ni mwalimu wa MAKER-BOT. Eleza command moja tu kwa Kiswahili rahisi, hatua za kuitumia na mfano mmoja. Usibuni uwezo tofauti na maelezo uliyopewa. Rudisha post pekee.'
              : 'You are a MAKER-BOT tutor. Explain exactly one command in simple English, how to use it and one example. Do not invent features beyond the supplied description. Return only the post.' },
            { role: 'user', content: `Fundisha command ${lesson.command}. Kazi yake: ${lesson.purpose}. Onyesha syntax ${lesson.command} na mfano unaofaa. Epuka kurudia post hizi: ${recent.join('\\n---\\n')}` }
          ], temperature: 0.7, max_tokens: 280
        });
        content = String(generated?.reply || '').trim();
      } catch (error) {
        console.warn('[CHANNEL AUTO-POST] Command lesson generation failed:', error?.message || error);
      }
      if (!content || content.length > 1800 || content.toLowerCase().includes('menu au help')) content = lessonFallback;
      if (recent.some(old => channelPostSimilarity(content, old) >= 0.20)) {
        throw new Error('Repeated command lesson blocked; waiting for a fresh lesson.');
      }
      storedContent = content;
    } else if (postType === 'poll') {
      let question = '';
      let options = [];
      let correctAnswer = '';
      try {
        const generated = await groqChat({
          messages: [
            { role: 'system', content: language === 'sw'
              ? 'Tengeneza quiz sahihi kwa Kiswahili. Rudisha JSON pekee yenye question, options (chaguo 4 tofauti), correctAnswer. Jibu lilingane na chaguo moja.'
              : 'Create an accurate English quiz. Return JSON only with question, options (exactly 4 distinct choices), correctAnswer. The answer must match one choice.' },
            { role: 'user', content: 'Create a fresh MAKER-BOT Channel quiz about ' + topic + '. Language: ' + languageName + '. Avoid repeating: ' + recent.join('\n---\n') }
          ],
          temperature: 0.85, max_tokens: 220
        });
        const raw = String(generated?.reply || '').trim();
        const parsed = JSON.parse(raw);
        question = String(parsed?.question || '').trim();
        options = Array.isArray(parsed?.options) ? parsed.options.map(x => String(x).trim()) : [];
        correctAnswer = String(parsed?.correctAnswer || '').trim();
        if (!question || question.length > 255 || options.length !== 4 || options.some(x => !x || x.length > 100) ||
            new Set(options.map(x => x.toLowerCase())).size !== 4 ||
            !options.some(x => x.toLowerCase() === correctAnswer.toLowerCase())) question = '';
      } catch (error) {
        console.warn('[CHANNEL AUTO-POST] Quiz generation failed:', error?.message || error);
      }
      if (!question) {
        throw new Error('AI could not create a fresh valid poll; repeated fallback polls are disabled.');
      }
      storedContent = [question, ...options].join(' | ');
      poll = { name: '🤖 MAKER-BOT QUIZ\n' + question, values: options, selectableCount: 1, correctAnswer };
    } else {
      try {
        const generated = await groqChat({
          messages: [
            { role: 'system', content: language === 'sw'
              ? 'Andika post moja ya WhatsApp Channel kwa Kiswahili. Rudisha ujumbe pekee, si JSON. Uwe na kichwa kifupi na ushauri wenye manufaa. Usibuni vipengele vya MAKER-BOT, bei au ahadi.'
              : 'Write one useful WhatsApp Channel post in English. Return text only, not JSON. Include a short heading and useful advice. Do not invent MAKER-BOT features, prices or promises.' },
            { role: 'user', content: 'Post type: ' + postType + '. Topic: ' + topic + '. Audience: MAKER-BOT followers. Language: ' + languageName + '. Keep under 1200 characters. Do not make it a quiz or question. Avoid these previous posts: ' + recent.join('\n---\n') }
          ],
          temperature: 0.82, max_tokens: 350
        });
        content = String(generated?.reply || '').trim();
      } catch (error) {
        console.warn('[CHANNEL AUTO-POST] Text generation failed; using fallback:', error?.message || error);
      }
      if (!content || content.length > 1800 || /^\s*[\[{]/.test(content)) content = fallback[language][postType];
      if (recent.some(old => channelPostSimilarity(content, old) >= 0.24)) content = fallback[language][postType];
      storedContent = content;
    }
    if (!storedContent) throw new Error('AutoPost content generation returned empty content.');
    const contentHash = crypto.createHash('sha256').update(storedContent.toLowerCase().replace(/\s+/g, ' ')).digest('hex');
    if (state.deliveries[contentHash]) throw new Error('Duplicate AutoPost content blocked.');
    if (recent.some(old => channelPostSimilarity(storedContent, old) >= 0.20)) {
      throw new Error('Near-duplicate AutoPost content blocked.');
    }
    const title = 'MAKER-BOT | ' + postType.toUpperCase();
    reservedId = contentHash;
    state.lastPostedDate = today;
    state.lastAttemptAt = now.toISO();
    state.deliveries[reservedId] = { status: 'sending', title, content: storedContent, topic, language, postType, reservedAt: now.toISO() };
    state.deliveries = Object.fromEntries(Object.entries(state.deliveries).slice(-500));
    await writeChannelAutoPostState(state);
    let result;
    if (poll) {
      result = await sock.sendMessage(autoPostChannelJid, { poll });
    } else {
      const imageBuffer = await getLightweightAutoPostImage(postType);
      result = imageBuffer
        ? await sock.sendMessage(autoPostChannelJid, { image: imageBuffer, caption: content })
        : await sock.sendMessage(autoPostChannelJid, { text: content });
    }
    const sentAt = DateTime.now().setZone('Africa/Dar_es_Salaam').toISO();
    state.deliveries[reservedId] = { status: 'sent', title, content: storedContent, topic, language, postType, sentAt, whatsappMessageId: result?.key?.id || null };
    state.lastPostedAt = sentAt;
    if (postType === 'poll') {
      state.lastPollPostedDate = today;
      state.lastPollPostedAt = sentAt;
    }
    if (postType === 'tutorial') state.tutorialCommandIndex = (lessonIndex + 1) % commandLessons.length;
    state.topicIndex = topicIndex + 1;
    state.postTypeIndex = (postTypeIndex + 1) % postTypes.length;
    state.lastSuccessfulLanguage = language;
    state.nextLanguage = language === 'sw' ? 'en' : 'sw';
    state.lastError = null;
    state.lastFailureAt = null;
    await writeChannelAutoPostState(state);
    console.log('[CHANNEL AUTO-POST] ' + postType.toUpperCase() + ' SUCCESS language=' + language + ' interval=' + intervalMinutes + 'm jid=' + CHANNEL_JID + ' messageId=' + (result?.key?.id || 'unknown'));

  } catch (error) {
    try {
      const latest = await readChannelAutoPostState();
      const failedAt = DateTime.now().setZone('Africa/Dar_es_Salaam');
      const errorText = String(error?.message || error).slice(0, 500);
      if (reservedId) {
        latest.deliveries ||= {};
        latest.deliveries[reservedId] = {
          ...(latest.deliveries[reservedId] || {}),
          status: 'unknown',
          failedAt: failedAt.toISO(),
          error: errorText
        };
      }
      latest.lastFailureAt = failedAt.toISO();
      latest.lastError = errorText;
      // Retry after 15 minutes instead of silently waiting the full posting interval.
      latest.lastAttemptAt = failedAt.minus({ minutes: Math.max(intervalMinutes - 15, 0) }).toISO();
      await writeChannelAutoPostState(latest);
    } catch (stateError) {
      console.error('[CHANNEL AUTO-POST] State save failed:', stateError?.message || stateError);
    }
    console.error('[CHANNEL AUTO-POST] Daily post failed:', error?.message || error);
  } finally {
    channelAutoPostInFlight = false;
  }
}

function readChannelAutoPostSettings() {
  const saved = readJsonFile(CHANNEL_AUTO_POST_SETTINGS_FILE, {});
  const intervalMinutes = Number(saved.intervalMinutes);
  const developmentIntervalMinutes = Number(saved.developmentIntervalMinutes);
  const channelId = Object.prototype.hasOwnProperty.call(MANAGED_DASHBOARD_CHANNELS, saved.channelId)
    ? saved.channelId
    : DEFAULT_CHANNEL_AUTO_POST_SETTINGS.channelId;
  return {
    enabled: saved.enabled === undefined ? DEFAULT_CHANNEL_AUTO_POST_SETTINGS.enabled : saved.enabled === true,
    intervalMinutes: Number.isInteger(intervalMinutes) && intervalMinutes >= 240 && intervalMinutes <= 10080
      ? intervalMinutes
      : DEFAULT_CHANNEL_AUTO_POST_SETTINGS.intervalMinutes,
    developmentIntervalMinutes: Number.isInteger(developmentIntervalMinutes) && developmentIntervalMinutes >= 60 && developmentIntervalMinutes <= 10080
      ? developmentIntervalMinutes
      : DEFAULT_CHANNEL_AUTO_POST_SETTINGS.developmentIntervalMinutes,
    channelId
  };
}

function writeChannelAutoPostSettings(value = {}) {
  const intervalMinutes = Number(value.intervalMinutes);
  const developmentIntervalMinutes = Number(value.developmentIntervalMinutes ?? DEFAULT_CHANNEL_AUTO_POST_SETTINGS.developmentIntervalMinutes);
  if (!Number.isInteger(intervalMinutes) || intervalMinutes < 240 || intervalMinutes > 10080) {
    throw new Error('Muda wa post za kawaida lazima uwe angalau saa 4 na usizidi siku 7.');
  }
  if (!Number.isInteger(developmentIntervalMinutes) || developmentIntervalMinutes < 60 || developmentIntervalMinutes > 10080) {
    throw new Error('Muda wa mada za development lazima uwe kati ya dakika 60 na siku 7.');
  }
  const channelId = String(value.channelId || DEFAULT_CHANNEL_AUTO_POST_SETTINGS.channelId);
  if (!Object.prototype.hasOwnProperty.call(MANAGED_DASHBOARD_CHANNELS, channelId)) {
    throw new Error('Chagua mojawapo ya Channels zilizoidhinishwa.');
  }
  const settings = { enabled: value.enabled === true, intervalMinutes, developmentIntervalMinutes, channelId };
  writeJsonFileAtomically(CHANNEL_AUTO_POST_SETTINGS_FILE, settings);
  return settings;
}

function startChannelAutoPoster(sock, options = {}) {
  stopChannelAutoPoster();
  if (!isChannelSocketReady(sock)) {
    console.warn('[CHANNEL AUTO-POST] Haijaanza: WhatsApp connection haipo.');
    return;
  }

  const settings = readChannelAutoPostSettings();
  const selectedChannel = MANAGED_DASHBOARD_CHANNELS[settings.channelId] || MANAGED_DASHBOARD_CHANNELS['lipa-supervisor'];
  console.log(`[CHANNEL AUTO-POST] Scheduler ready. Enabled=${settings.enabled}; interval=${settings.intervalMinutes} minutes. Channel: ${selectedChannel.name}`);
  // Normal reconnects check immediately. Self-repair can restore only the timer
  // without triggering an extra publication attempt.
  if (options.runImmediately !== false) {
    publishNextGitHubMessage(sock).catch(error =>
      console.error('[CHANNEL AUTO-POST] Initial check failed:', error?.message || error)
    );
  }
  channelAutoPostTimer = setInterval(() => {
    publishNextGitHubMessage(sock).catch(error =>
      console.error('[CHANNEL AUTO-POST] Scheduler error:', error?.message || error)
    );
  }, CHANNEL_AUTO_POST_INTERVAL_MS);
}

function requireChannelPanel(req, res, next) {
  if (!CHANNEL_PANEL_PASSWORD) return res.status(503).json({ error: 'Weka CHANNEL_PANEL_PASSWORD kwenye Heroku Config Vars kwanza.' });
  const supplied = Buffer.from(req.get('x-panel-password') || '');
  const expected = Buffer.from(CHANNEL_PANEL_PASSWORD);
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) {
    return res.status(401).json({ error: 'Password si sahihi.' });
  }
  next();
}

/* MAKER CHANNEL MESSAGES API */
const CHANNEL_API_KEY = process.env.CHANNEL_API_KEY || '';
// Prevent duplicate requests while this process is alive. The channel app also
// records "sending" before calling this endpoint, so uncertain deliveries are not retried.
const channelApiDeliveries = new Map();
const channelApiInFlight = new Set();

app.post('/api/automation/content-chat', express.json({ limit: '100kb' }), async (req, res) => {
  const suppliedKey = Buffer.from(String(req.get('x-api-key') || ''));
  const expectedKey = Buffer.from(String(CHANNEL_API_KEY));
  if (!CHANNEL_API_KEY || suppliedKey.length !== expectedKey.length || !crypto.timingSafeEqual(suppliedKey, expectedKey)) {
    return res.status(401).json({ success: false, error: 'Unauthorized' });
  }
  const channelId = String(req.body?.channelId || '');
  const channelProfiles = {
    'maker-tech': {
      name: 'MAKER-TECH AND ONLINE SERVICES',
      system: [
        'Wewe ni mshauri wa maudhui wa MAKER-TECH AND ONLINE SERVICES pekee.',
        'Lengo ni teknolojia, mifumo ya kidijitali, huduma za mtandaoni, bidhaa na matangazo ya huduma za MAKER-TECH.',
        'Usijibu kama mshauri wa LIPA SUPERVISOR VODACOM. Usitengeneze maudhui ya mauzo ya Vodacom, usimamizi wa mawakala wa Vodacom au huduma za LIPA SUPERVISOR.',
        'Mtumiaji akiomba mada ya LIPA SUPERVISOR au Vodacom, mweleze kwa heshima kuwa yuko kwenye dashboard ya MAKER-TECH na amfungue LIPA SUPERVISOR VODACOM.',
        'Zungumza kwa Kiswahili cha kawaida isipokuwa mtumiaji aombe lugha nyingine. Jadili mawazo, pendekeza mada na andaa rasimu zinazohusu MAKER-TECH pekee.',
        'Usibuni huduma, bei, taratibu au ahadi ambazo hazijathibitishwa. Andaa rasimu tu; usidai umetuma au kuchapisha ikiwa mfumo haujafanya hivyo.',
        'Mtindo wa majibu: kuwa mfupi, wa kawaida na wa kirafiki. Jibu swali moja kwa moja; eleza zaidi tu ukiombwa au inapohitajika. Usitumie alama za nyota (*), bold, vichwa vikubwa au emoji nyingi. Tumia maandishi rahisi na orodha fupi pale tu zinaposaidia.',
        'Elewa amri za mtumiaji kwa Kiswahili cha kawaida. Ikiwa anaomba kitendo ambacho API hii haijaunganishwa nacho, eleza kwa sentensi fupi kuwa bado hakiwezi kutekelezwa; usijifanye umekifanya.'
      ].join(' ')
    },
    'lipa-supervisor': {
      name: 'LIPA SUPERVISOR VODACOM',
      system: [
        'Wewe ni mshauri wa maudhui wa LIPA SUPERVISOR VODACOM pekee.',
        'Lenga maudhui ya vitendo kwa wasimamizi na mawakala: mbinu za mauzo, huduma kwa wateja, mawasiliano, nidhamu ya kazi, kufuatilia wateja, malengo na hamasa ya kazi.',
        'Usijibu kama mshauri wa MAKER-TECH. Usitengeneze matangazo ya teknolojia, mifumo ya kidijitali au huduma za MAKER-TECH.',
        'Mtumiaji akiomba mada ya MAKER-TECH au huduma za teknolojia, mweleze kwa heshima kuwa yuko kwenye dashboard ya LIPA SUPERVISOR VODACOM na amfungue MAKER-TECH.',
        'Zungumza kwa Kiswahili cha kawaida isipokuwa mtumiaji aombe lugha nyingine. Tumia mtindo wenye kichwa kinachovutia, hatua za vitendo, hamasa fupi, emoji zinazofaa na hitimisho lenye nguvu.',
        'Usibuni taratibu rasmi za Vodacom, ada, namba za mawasiliano, masharti au ahadi za mapato/mafanikio. Andaa rasimu tu; usidai umetuma au kuchapisha ikiwa mfumo haujafanya hivyo.',
        'Mtindo wa majibu: kuwa mfupi, wa kawaida na wa kirafiki. Jibu swali moja kwa moja; eleza zaidi tu ukiombwa au inapohitajika. Usitumie alama za nyota (*), bold, vichwa vikubwa au emoji nyingi. Tumia maandishi rahisi na orodha fupi pale tu zinaposaidia.',
        'Elewa amri za mtumiaji kwa Kiswahili cha kawaida. Ikiwa anaomba kitendo ambacho API hii haijaunganishwa nacho, eleza kwa sentensi fupi kuwa bado hakiwezi kutekelezwa; usijifanye umekifanya.'
      ].join(' ')
    }
  };
  const profile = channelProfiles[channelId];
  if (!profile) return res.status(400).json({ success: false, error: 'Chagua Channel halali kabla ya kuzungumza na AI.' });
  const incoming = Array.isArray(req.body?.messages) ? req.body.messages.slice(-16) : [];
  const messages = incoming
    .filter(item => item && ['user', 'assistant'].includes(item.role) && typeof item.content === 'string')
    .map(item => ({ role: item.role, content: item.content.trim().slice(0, 4000) }))
    .filter(item => item.content);
  if (!messages.length || messages[messages.length - 1].role !== 'user') {
    return res.status(400).json({ success: false, error: 'Tuma ujumbe wako kwanza.' });
  }
  const system = { role: 'system', content: profile.system + ' Jina la Channel inayosimamiwa sasa ni ' + profile.name + '. Majibu yote yabaki ndani ya mada na hadhira ya Channel hii pekee.' };
  try {
    const result = await groqChat({ messages: [system, ...messages], temperature: 0.75, max_tokens: 650 });
    return res.json({ success: true, channelId, reply: result.reply });
  } catch (error) {
    console.error('[CONTENT ASSISTANT]', error?.message || error);
    return res.status(502).json({ success: false, error: 'AI haipatikani kwa sasa. Jaribu tena baada ya muda.' });
  }
});

app.get('/api/automation/autopost-settings', async (req, res) => {
  const suppliedKey = Buffer.from(String(req.get('x-api-key') || ''));
  const expectedKey = Buffer.from(String(CHANNEL_API_KEY));
  if (!CHANNEL_API_KEY || suppliedKey.length !== expectedKey.length || !crypto.timingSafeEqual(suppliedKey, expectedKey)) {
    return res.status(401).json({ success: false, error: 'Unauthorized' });
  }
  const settings = readChannelAutoPostSettings();
  const state = await readChannelAutoPostState();
  const recentPosts = Object.values(state.deliveries || {})
    .filter(item => item && typeof item === 'object')
    .slice(-20).reverse()
    .map(item => ({
      title: item.title || 'MAKER-BOT AI AutoPost',
      status: item.status || 'unknown',
      sentAt: item.sentAt || null,
      failedAt: item.failedAt || null,
      topic: item.topic || null,
      language: item.language || null,
      error: item.error || null,
      content: String(item.content || '').slice(0, 1200)
    }));
  res.json({
    ...settings,
    schedulerRunning: Boolean(channelAutoPostTimer),
    whatsappConnected: isChannelSocketReady(currentSock),
    lastPostedAt: state.lastPostedAt || null,
    lastAttemptAt: state.lastAttemptAt || null,
    lastFailureAt: state.lastFailureAt || null,
    lastError: state.lastError || null,
    recentPosts
  });
});

app.put('/api/automation/autopost-settings', express.json({ limit: '10kb' }), (req, res) => {
  const suppliedKey = Buffer.from(String(req.get('x-api-key') || ''));
  const expectedKey = Buffer.from(String(CHANNEL_API_KEY));
  if (!CHANNEL_API_KEY || suppliedKey.length !== expectedKey.length || !crypto.timingSafeEqual(suppliedKey, expectedKey)) {
    return res.status(401).json({ success: false, error: 'Unauthorized' });
  }
  try {
    const settings = writeChannelAutoPostSettings(req.body || {});
    res.json({ success: true, ...settings });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.post('/api/automation/channel-send', express.json({ limit: '100kb' }), async (req, res) => {
  const suppliedKey = Buffer.from(String(req.get('x-api-key') || ''));
  const expectedKey = Buffer.from(String(CHANNEL_API_KEY));

  if (!CHANNEL_API_KEY || suppliedKey.length !== expectedKey.length ||
      !crypto.timingSafeEqual(suppliedKey, expectedKey)) {
    return res.status(401).json({ success: false, status: 'failed', error: 'Unauthorized' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const messageId = typeof body.messageId === 'string' ? body.messageId.trim() : '';
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  const channelId = typeof body.channelId === 'string' ? body.channelId : 'lipa-supervisor';

  if (!messageId || !title || !text || messageId.length > 200 || title.length > 500 || text.length > 60000 || !Object.prototype.hasOwnProperty.call(MANAGED_DASHBOARD_CHANNELS, channelId)) {
    return res.status(400).json({ success: false, status: 'failed', error: 'Invalid message data' });
  }

  const previousStatus = channelApiDeliveries.get(messageId);
  if (previousStatus || channelApiInFlight.has(messageId)) {
    return res.status(409).json({
      success: false,
      status: previousStatus || 'sending',
      error: 'Message already processed or in progress. Do not retry.'
    });
  }

  const sock = currentSock;
  if (!isChannelSocketReady(sock)) {
    return res.status(503).json({
      success: false,
      status: 'failed',
      error: 'WhatsApp connection unavailable. Connect the bot before approving.'
    });
  }

  channelApiInFlight.add(messageId);
  channelApiDeliveries.set(messageId, 'sending');
  let sendStarted = false;

  try {
    const target = await resolveManagedDashboardChannel(sock, channelId);
    const message = `*${title}*\n\n${text}`;
    sendStarted = true;
    const result = await sock.sendMessage(target.jid, { text: message });
    channelApiDeliveries.set(messageId, 'sent');

    console.log(`[MAKER CHANNEL AUTOMATION] Delivered message ${messageId} to ${target.name} (${target.jid})`);
    return res.status(200).json({
      success: true,
      status: 'sent',
      messageId,
      channelId,
      channelName: target.name,
      whatsappMessageId: result?.key?.id || null
    });
  } catch (error) {
    // Never retry automatically: WhatsApp may have accepted the message before
    // the connection failed while returning the acknowledgement.
    const deliveryStatus = sendStarted ? 'unknown' : 'failed';
    channelApiDeliveries.set(messageId, deliveryStatus);
    console.error('[MAKER CHANNEL AUTOMATION] Delivery error:', error?.message || error);
    return res.status(502).json({
      success: false,
      status: deliveryStatus,
      error: sendStarted
        ? 'Delivery status unknown. Do not retry.'
        : 'Channel haikuweza kuthibitishwa. Hakuna ujumbe uliotumwa; kagua link na ujaribu tena kwa rasimu mpya.'
    });
  } finally {
    channelApiInFlight.delete(messageId);
  }
});

console.log('[MAKER CHANNEL AUTOMATION] POST /api/automation/channel-send registered');


// GitHub pushes create an editable draft; they do NOT publish automatically.
app.post('/github-webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    if (!GITHUB_WEBHOOK_SECRET) return res.status(503).send('GITHUB_WEBHOOK_SECRET haijawekwa.');
    const signature = req.get('x-hub-signature-256') || '';
    const delivery = req.get('x-github-delivery') || '';
    if (req.get('x-github-event') !== 'push' || !signature || !delivery) return res.status(400).send('Invalid GitHub webhook.');
    const expected = 'sha256=' + crypto.createHmac('sha256', GITHUB_WEBHOOK_SECRET).update(req.body).digest('hex');
    const receivedBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expected);
    if (receivedBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(receivedBuffer, expectedBuffer)) return res.status(401).send('Invalid webhook signature.');
    if (processedGitHubDeliveries.has(delivery)) return res.status(200).send('Already processed.');
    if (processingGitHubDeliveries.has(delivery)) return res.status(202).send('Delivery is already being processed.');
    const payload = JSON.parse(req.body.toString('utf8'));
    if (payload.repository?.full_name !== 'maker-8841/maker-bot' || payload.ref !== 'refs/heads/main' || payload.deleted || !payload.commits?.length) {
      saveGitHubDelivery(delivery, 'ignored');
      processedGitHubDeliveries.add(delivery);
      return res.status(200).send('No MAKER BOT main-branch update.');
    }
    const details = payload.commits.slice(-5).map((commit, i) => {
      const title = String(commit.message || 'Mabadiliko mapya').split('\n')[0].slice(0, 180);
      return `${i + 1}. ${title}`;
    });
    const changedFiles = [...new Set(payload.commits.flatMap(commit => [
      ...(commit.added || []), ...(commit.modified || []), ...(commit.removed || [])
    ]))].slice(0, 10);
    const post = `🚀 *MAKER BOT — UPDATE MPYA!*\n\nMaboresho mapya yamewekwa kwenye MAKER BOT:\n\n${details.join('\n')}\n\n${changedFiles.length ? '📂 Mafaili: \n' + changedFiles.join(', ') : ''}\n\n🤖 Endelea kutumia MAKER BOT.\n— MAKER-TECH`;
    const sock = currentSock;
    if (!isChannelSocketReady(sock)) return res.status(503).send('WhatsApp bot haijaunganishwa. GitHub itahitaji kutuma webhook tena.');

    processingGitHubDeliveries.add(delivery);
    try {
      // Reserve before sending so a GitHub retry cannot duplicate an uncertain delivery.
      saveGitHubDelivery(delivery, 'unknown');
      processedGitHubDeliveries.add(delivery);
      await sock.sendMessage(CHANNEL_JID, { text: post });
      saveGitHubDelivery(delivery, 'sent');
    } finally {
      processingGitHubDeliveries.delete(delivery);
    }

    pendingChannelDraft = { text: post, source: 'GitHub — Sent', createdAt: new Date().toISOString(), deliveryId: delivery };
    console.log('✅ [GITHUB WEBHOOK] Update ya GitHub imetumwa moja kwa moja kwenye WhatsApp Channel.');
    return res.status(200).send('Update announced to WhatsApp Channel.');
  } catch (error) {
    console.error('[GITHUB WEBHOOK]', error?.message || error);
    return res.status(500).send('Webhook processing failed.');
  }
});

app.get('/api/channel-draft', requireChannelPanel, (req, res) => {
  res.json({ draft: pendingChannelDraft, connected: isChannelSocketReady(currentSock) });
});
app.post('/api/channel-draft', express.json({ limit: '100kb' }), requireChannelPanel, (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text) return res.status(400).json({ error: 'Andika ujumbe kwanza.' });
  if (text.length > 60000) return res.status(400).json({ error: 'Ujumbe ni mrefu mno.' });
  pendingChannelDraft = { text, source: 'Manual / Edited', createdAt: new Date().toISOString(), deliveryId: pendingChannelDraft.deliveryId };
  res.json({ ok: true, draft: pendingChannelDraft });
});
app.post('/api/channel-send', express.json({ limit: '100kb' }), requireChannelPanel, async (req, res) => {
  try {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text) return res.status(400).json({ error: 'Hakuna ujumbe wa kutuma.' });
    const sock = currentSock;
    if (!isChannelSocketReady(sock)) return res.status(503).json({ error: 'Bot haijaunganishwa WhatsApp kwa sasa.' });
    await sock.sendMessage(CHANNEL_JID, { text });
    pendingChannelDraft = { text: '', source: 'Sent', createdAt: new Date().toISOString(), deliveryId: null };
    console.log('✅ [CHANNEL EDITOR] Ujumbe umetumwa kwenye WhatsApp Channel kwa idhini ya admin.');
    res.json({ ok: true, message: 'Ujumbe umetumwa kwenye Channel.' });
  } catch (error) {
    console.error('[CHANNEL SEND]', error?.message || error);
    res.status(500).json({ error: 'Imeshindikana kutuma ujumbe.' });
  }
});
app.post('/api/channel-clear', express.json(), requireChannelPanel, (req, res) => {
  pendingChannelDraft = { text: '', source: 'manual', createdAt: null, deliveryId: null };
  res.json({ ok: true });
});

// Private editor: write, preview, edit, then explicitly send.
app.get('/channel-updates', (req, res) => {
  res.type('html').send(`<!doctype html><html lang="sw"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MAKER BOT — Channel Updates</title>
<style>*{box-sizing:border-box}body{margin:0;background:#080d16;color:#edf4ff;font-family:Arial,sans-serif}main{max-width:850px;margin:28px auto;padding:18px}.card{background:#111b2b;border:1px solid #26364e;border-radius:16px;padding:20px;margin:14px 0}h1{margin:0 0 8px;color:#55b8ff}p{color:#aabbd0;line-height:1.5}input,textarea{width:100%;background:#08111f;color:#fff;border:1px solid #344963;border-radius:10px;padding:13px;font:15px Arial}textarea{min-height:230px;resize:vertical;line-height:1.55}button{border:0;border-radius:10px;padding:12px 17px;margin:7px 5px 0 0;font-weight:bold;cursor:pointer;background:#168be0;color:white}button.secondary{background:#33445c}button.send{background:#08a66a}.preview{white-space:pre-wrap;overflow-wrap:anywhere;background:#08111f;border:1px solid #344963;border-radius:10px;padding:16px;min-height:100px;line-height:1.55}.status{padding:10px;border-radius:9px;background:#17283b;color:#b9d9f5;margin-top:12px}.small{font-size:13px;color:#91a5bd}</style></head><body><main>
<h1>MAKER BOT — Channel Editor</h1><p>Andika post au pokea draft kutoka GitHub. Isome, ibadilishe, angalia preview, kisha bonyeza TUMA ukiwa tayari. Hakuna post itakayotumwa yenyewe.</p>
<section class="card" id="login"><h3>Admin password</h3><input id="password" type="password" placeholder="Weka CHANNEL_PANEL_PASSWORD"><button onclick="login()">Fungua Editor</button><div id="loginStatus" class="status">Inahitaji password ya admin.</div></section>
<section class="card" id="editor" hidden><div class="small" id="meta">Draft / Manual post</div><h3>Andika au hariri ujumbe</h3><textarea id="draft" placeholder="Andika ujumbe wa WhatsApp Channel hapa..."></textarea><div><button onclick="preview()">ANGALIA PREVIEW</button><button class="secondary" onclick="saveDraft()">HIFADHI DRAFT</button><button class="secondary" onclick="newPost()">POST MPYA</button><button class="send" onclick="sendPost()">TUMA KWENYE CHANNEL</button></div><h3>Preview ya post</h3><div class="preview" id="preview">Ujumbe wako utaonekana hapa.</div><div class="status" id="status">Editor tayari.</div></section>
</main><script>
let pass='';const $=id=>document.getElementById(id);
async function api(url,method='GET',body){const r=await fetch(url,{method,headers:{'Content-Type':'application/json','x-panel-password':pass},body:body?JSON.stringify(body):undefined});const d=await r.json().catch(()=>({error:'Server response si sahihi.'}));if(!r.ok)throw new Error(d.error||'Hitilafu imetokea.');return d;}
async function login(){pass=$('password').value;try{const d=await api('/api/channel-draft');$('login').hidden=true;$('editor').hidden=false;$('draft').value=d.draft?.text||'';$('meta').textContent='Chanzo: '+(d.draft?.source||'Manual')+' | WhatsApp: '+(d.connected?'Imeunganishwa':'Haijaunganishwa');preview();$('status').textContent='Umeingia. '+(d.connected?'Bot iko online.':'Bot haijaunganishwa kwa sasa.');}catch(e){$('loginStatus').textContent=e.message;}}
function preview(){$('preview').textContent=$('draft').value||'Hakuna ujumbe bado.';}
async function saveDraft(){try{await api('/api/channel-draft','POST',{text:$('draft').value});preview();$('status').textContent='Draft imehifadhiwa. Bado haijatumwa.';}catch(e){$('status').textContent=e.message;}}
function newPost(){$('draft').value='';preview();$('status').textContent='Andika post mpya.';}
async function sendPost(){const text=$('draft').value.trim();if(!text){$('status').textContent='Andika ujumbe kwanza.';return;}if(!confirm('Una uhakika unataka kutuma post hii kwenye WhatsApp Channel?'))return;try{const d=await api('/api/channel-send','POST',{text});$('draft').value='';preview();$('status').textContent=d.message;}catch(e){$('status').textContent=e.message;}}
$('draft').addEventListener('input',preview);
</script></body></html>`);
});

app.use(express.static('public'));
app.get("/", (req, res) => { res.sendFile(path.join(__dirname, 'public', 'index.html')); });
app.get("/health", async (req, res) => {
  await commandsReady;
  const activeClient = global._dmlCurrentClient;
  const whatsappConnected = Boolean(activeClient?.user?.id && activeClient?.ws && (activeClient.ws.isOpen === true || activeClient.ws.readyState === 1));
  const failedPlugins = Array.isArray(pluginLoadReport?.failed) ? pluginLoadReport.failed.length : 0;
  const savedSettings = await getSettings();
  const channelAutoPostState = savedSettings?.channel_auto_post_state || {};
  const channelAutoPostSettings = readChannelAutoPostSettings();
  const diagnostics = await collectSelfDiagnostics();
  global._makerBotDiagnostics = diagnostics;
  res.json({
    status: whatsappConnected && failedPlugins === 0 && diagnostics.issues.length === 0 ? "ok" : "degraded",
    diagnostics,
    service: "MAKER-BOT",
    uptimeSeconds: Math.floor(process.uptime()),
    node: process.version,
    whatsappConnected,
    channelAutoPostEnabled: channelAutoPostSettings.enabled,
    channelAutoPostSchedulerRunning: Boolean(channelAutoPostTimer),
    channelLastPostedAt: channelAutoPostState.lastPostedAt || null,
    channelLastAttemptAt: channelAutoPostState.lastAttemptAt || null,
    channelAutoPostHasRecentError: Boolean(channelAutoPostState.lastError),
    commandsLoaded: totalCommands,
    pluginsDiscovered: pluginLoadReport?.discovered || 0,
    pluginsLoaded: pluginLoadReport?.loaded || 0,
    pluginsFailed: failedPlugins,
    release: process.env.HEROKU_SLUG_COMMIT || process.env.SOURCE_VERSION || process.env.GIT_COMMIT || null
  });
});

// MAKER BOT SELF-DIAGNOSTICS: read-only checks plus narrowly scoped safe recovery.
// It never edits/deletes WhatsApp auth/session files or changes credentials.
let selfDiagnosticsTimer = null;
let lastDiagnosticsFingerprint = '';
let lastDiagnosticsAlertAt = 0;

async function collectSelfDiagnostics(options = {}) {
  const allowSafeRepair = options.allowSafeRepair === true;
  const sock = currentSock || global._dmlCurrentClient;
  const whatsappConnected = isChannelSocketReady(sock);
  const settings = readChannelAutoPostSettings();
  let savedState = {};
  try {
    const dbSettings = await getSettings();
    savedState = dbSettings?.channel_auto_post_state || {};
  } catch {}
  const issues = [];

  if (!whatsappConnected) {
    issues.push({
      code: 'WHATSAPP_DISCONNECTED',
      level: 'critical',
      title: 'WhatsApp haijaunganishwa',
      detail: 'Bot server inaweza kujibu API lakini WhatsApp socket haipo tayari.',
      recommendation: 'Angalia Heroku logs na hali ya WhatsApp. Usifute Session/auth; tumia utaratibu wa kawaida wa reconnect.'
    });
  }
  const failedPlugins = Array.isArray(pluginLoadReport?.failed) ? pluginLoadReport.failed : [];
  if (failedPlugins.length) {
    issues.push({
      code: 'PLUGIN_LOAD_FAILURE',
      level: 'warning',
      title: 'Baadhi ya plugins hazikupakia',
      detail: failedPlugins.length + ' plugin(s) zimeshindwa kupakia.',
      recommendation: 'Kagua majina ya plugins na error zao kwenye startup logs; usifute plugins moja kwa moja.'
    });
  }
  if (allowSafeRepair && settings.enabled && whatsappConnected && !channelAutoPostTimer) {
    // Safe repair: restore the interval only. Do not run an immediate publish,
    // so recovery cannot unexpectedly send a queued post.
    try {
      startChannelAutoPoster(sock, { runImmediately: false });
      console.log('[SELF-DIAGNOSTICS] Safe repair: AutoPost scheduler timer restored.');
    } catch (error) {
      issues.push({
        code: 'AUTOPOST_REPAIR_FAILED',
        level: 'critical',
        title: 'AutoPost scheduler haikuweza kujirekebisha',
        detail: String(error?.message || error).slice(0, 240),
        recommendation: 'Kagua startup/runtime logs na mipangilio ya AutoPost.'
      });
    }
  }
  if (settings.enabled && whatsappConnected && !channelAutoPostTimer) {
    issues.push({
      code: 'AUTOPOST_SCHEDULER_STOPPED',
      level: 'critical',
      title: 'AutoPost scheduler imesimama',
      detail: 'Ratiba imewezeshwa lakini timer haijaanza.',
      recommendation: 'Restart scheduler baada ya kuthibitisha WhatsApp connection.'
    });
  }
  if (savedState?.lastError) {
    issues.push({
      code: 'AUTOPOST_LAST_ERROR',
      level: 'warning',
      title: 'AutoPost ilipata hitilafu ya mwisho',
      detail: String(savedState.lastError).slice(0, 240),
      recommendation: 'Kagua chanzo cha post na logs. Ujumbe wenye hali unknown usitumwe tena bila uthibitisho.'
    });
  }
  if (!CHANNEL_API_KEY) {
    issues.push({
      code: 'CHANNEL_API_KEY_MISSING',
      level: 'critical',
      title: 'CHANNEL_API_KEY haijawekwa',
      detail: 'Dashboard haiwezi kuidhinisha post kupitia API ya bot.',
      recommendation: 'Weka CHANNEL_API_KEY kwenye Config Vars za MAKER-BOT na BOT_API_KEY inayolingana kwenye MAKER CHANNEL MESSAGES.'
    });
  }
  if (!totalCommands) {
    issues.push({
      code: 'COMMANDS_NOT_LOADED',
      level: 'critical',
      title: 'Commands hazijapakiwa',
      detail: 'Idadi ya commands zilizopakiwa ni sifuri.',
      recommendation: 'Kagua command handler na startup logs.'
    });
  }

  return {
    level: issues.some(x => x.level === 'critical') ? 'critical' : issues.length ? 'warning' : 'healthy',
    checkedAt: new Date().toISOString(),
    whatsappConnected,
    autoPostEnabled: settings.enabled,
    schedulerRunning: Boolean(channelAutoPostTimer),
    commandsLoaded: totalCommands,
    pluginsFailed: failedPlugins.length,
    issues
  };
}

async function runSelfDiagnostics() {
  try {
    const report = await collectSelfDiagnostics({ allowSafeRepair: true });
    lastDiagnosticsFingerprint = report.issues.map(x => x.code + ':' + x.detail).join('|');
    global._makerBotDiagnostics = report;
    // Silent background monitoring: never send health/configuration alerts to users or owner.
    return report;
  } catch (error) {
    console.error('[SELF-DIAGNOSTICS] Check failed:', error?.message || error);
    return null;
  }
}

// Owner-only WhatsApp commands call this function on demand.
// It reports diagnostics privately in the command chat and never exposes secrets.
globalThis.runMakerBotScan = async (mode = 'scan') => {
  const report = await collectSelfDiagnostics({ allowSafeRepair: mode === 'fix' });
  global._makerBotDiagnostics = report;
  return report;
};

app.get('/api/automation/diagnostics', async (req, res) => {
  const suppliedKey = Buffer.from(String(req.get('x-api-key') || ''));
  const expectedKey = Buffer.from(String(CHANNEL_API_KEY));
  if (!CHANNEL_API_KEY || suppliedKey.length !== expectedKey.length || !crypto.timingSafeEqual(suppliedKey, expectedKey)) {
    return res.status(401).json({ success: false, error: 'Unauthorized' });
  }
  const report = await collectSelfDiagnostics();
  global._makerBotDiagnostics = report;
  res.json(report);
});

if (!selfDiagnosticsTimer) {
  selfDiagnosticsTimer = setInterval(runSelfDiagnostics, 60 * 1000);
  setTimeout(runSelfDiagnostics, 15 * 1000);
}

app.listen(port, () => console.log(`Server running on port ${port}`));

startBackupInterval();
startDml();
      
