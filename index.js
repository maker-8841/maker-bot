import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

{
  const _ebPath = path.join(__dirname, 'node_modules/@whiskeysockets/baileys/lib/Utils/event-buffer.js');
  const _usPath = path.join(__dirname, 'node_modules/@whiskeysockets/baileys/lib/Socket/usync.js');
  let _needsRestart = false;

  if (fs.existsSync(_ebPath)) {
    let _src = fs.readFileSync(_ebPath, 'utf8');
    const _broken = "const stringifyMessageKey = (key) => `${key.remoteJid},${key.id},${key.fromMe ? '1' : '0'}`;";
    const _fixed  = "const stringifyMessageKey = (key) => key ? `${key.remoteJid},${key.id},${key.fromMe ? '1' : '0'}` : `null,${Date.now()}-${Math.random().toString(36).slice(2)},0`;";
    if (_src.includes(_broken)) {
      fs.writeFileSync(_ebPath, _src.replace(_broken, _fixed));
      console.log('[AutoPatch] ✅ event-buffer.js patched — restarting to apply...');
      _needsRestart = true;
    }
  }

  if (fs.existsSync(_usPath)) {
    let _src2 = fs.readFileSync(_usPath, 'utf8');
    const _o = 'const result = await query(iq);';
    const _n = 'const result = await query(iq, 8000); /* __USYNC_TIMEOUT_PATCH__ */';
    const _oldSlow = 'const result = await query(iq, 120000); /* __USYNC_TIMEOUT_PATCH__ */';
    if (_src2.includes(_o)) {
      fs.writeFileSync(_usPath, _src2.replace(_o, _n));
      _needsRestart = true;
    } else if (_src2.includes(_oldSlow)) {
      fs.writeFileSync(_usPath, _src2.replace(_oldSlow, _n));
      _needsRestart = true;
    }
  }

  if (_needsRestart) {
    const { spawn: _sp } = await import('child_process');
    _sp(process.execPath, process.argv.slice(1), { stdio: 'inherit', detached: false });
    process.exit(0);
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
import PhoneNumber from 'awesome-phonenumber';
import { imageToWebp, videoToWebp, writeExifImg, writeExifVid } from './lib/exif.js';
import { isUrl, generateMessageTag, getBuffer, getSizeMedia, fetchJson, sleep } from './lib/botFunctions.js';
import authenticationn from './auth/auth.js';
import { smsg } from './handlers/smsg.js';
import { rememberPoll } from './lib/pollSecrets.js';
import { recordChannelPost, pickMediaFields } from './lib/groupStatusStore.js';
import { notifyOwnerOfUpdate, maybeSendTestUpdateAlert } from './lib/updateChecker.js';
import { recordAntighostActivity } from './lib/antighostStore.js';
import { startAntighostSweeper } from './lib/antighost.js';
import { getBannedUsers, banUser, mapLidToPhone, getPhoneFromLid } from './database/config.js';
import { restoreFromGist, startBackupInterval } from './lib/dbBackup.js';
import { getCachedSettings, getCachedSettingsSync, invalidateSettings } from './lib/settingsCache.js';
import { botname } from './config/settings.js';
import { DateTime } from 'luxon';
import { commands, totalCommands, commandsReady } from './handlers/commandHandler.js';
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

const CHANNEL_JID = '120363403958418756@newsletter';

const CHANNEL_EMOJIS = ['❤️', '🫪', '👍🏻', '🤩', '⚡', '🗿', '😮'];
const DEV_NUMBER = '255785591288';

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
    if (!jid) return null;
    const lidNum = jid.split('@')[0].split(':')[0];
    const cached = lidPhoneCache.get(lidNum);
    if (cached) return cached;
    const stored = await getPhoneFromLid(lidNum).catch(() => null);
    if (stored) {
        lidPhoneCache.set(lidNum, stored);
        return stored;
    }
    if (!currentSock) return null;
    const formats = [jid, `${lidNum}:0@lid`, `${lidNum}@lid`];
    for (const fmt of formats) {
        try {
            const pn = await currentSock.signalRepository?.lidMapping?.getPNForLID?.(fmt);
            if (pn && typeof pn === 'string') {
                const num = pn.split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
                if (num.length >= 7 && num !== lidNum) {
                    cacheLidPhone(lidNum, num);
                    return num;
                }
            }
        } catch {}
    }
    return null;
}

globalThis.resolvePhoneFromLidAsync = resolvePhoneFromLidAsync;

function getDisplayNumber(senderJid) {
    if (!senderJid) return 'unknown';
    const raw = String(senderJid).split('@')[0].split(':')[0].replace(/\D/g, '');
    if (String(senderJid).includes('@lid')) {
        let phone = lidPhoneCache.get(raw) || resolvePhoneFromLid(senderJid);
        if (phone) {
            const n = String(phone).replace(/\D/g, '');
            if (n && n.length >= 7 && n.length <= 15) return `+${n}`;
        }
        return `user`;
    }
    return raw ? `+${raw}` : 'unknown';
}

async function resolveSenderFromGroup(senderJid, chatId, sock) {
    if (!senderJid || !chatId || !sock) return senderJid;
    if (!senderJid.endsWith('@lid')) return senderJid;
    const lidNum = senderJid.split('@')[0].split(':')[0];
    const cached = lidPhoneCache.get(lidNum);
    if (cached) return cached + '@s.whatsapp.net';
    try {
        const meta = await sock.groupMetadata(chatId);
        for (const p of meta.participants || []) {
            const pLid = (p.lid || '').split('@')[0].split(':')[0];
            const pJid = p.jid || p.id || '';
            if (pLid && pLid === lidNum && pJid && !pJid.endsWith('@lid')) {
                const phone = pJid.split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
                if (phone) { cacheLidPhone(lidNum, phone); return phone + '@s.whatsapp.net'; }
            }
        }
    } catch {}
    return senderJid;
}

async function autoScanGroupsForSudo(sock, sudoUsers, cachedGroups) {
    if (!sock || !sudoUsers?.length) return;
    try {
        const groups = cachedGroups || await sock.groupFetchAllParticipating();
        for (const [, meta] of Object.entries(groups || {})) {
            for (const p of meta.participants || []) {
                const pJid = p.jid || p.id || '';
                const pLid = (pJid && pJid.endsWith('@lid') ? pJid : (p.lid || '')).split('@')[0].split(':')[0];
                const phone = (p.phoneNumber || p.phone_number || p.pn || '').split('@')[0].split(':')[0].replace(/[^0-9]/g, '') || (!pJid.endsWith('@lid') ? pJid.split('@')[0].split(':')[0].replace(/[^0-9]/g, '') : '');
                if (!pLid || !phone) continue;
                const isSudo = sudoUsers.some(s => {
                    const sNum = String(s).replace(/[^0-9]/g, '');
                    return sNum === phone || phone.endsWith(sNum) || sNum.endsWith(phone);
                });
                if (isSudo) cacheLidPhone(pLid, phone);
  }        }
    } catch {}
}

globalThis.lidPhoneCache = lidPhoneCache;
globalThis.phoneLidCache = phoneLidCache;
globalThis.resolveSenderFromGroup = resolveSenderFromGroup;

function getCleanNumber(jid) {
    if (!jid) return 'Unknown';
    let num = resolvePhoneFromLid(jid);
    if (num && num.length > 12) num = num.slice(-12);
    return num || 'Unknown';
}

function resolveLidToJid(jid) {
  if (!jid) return jid;
  if (jid.endsWith('@lid')) {
    const lidNum = jid.split('@')[0].split(':')[0];
    const mapped = lidPhoneCache.get(lidNum);
    if (mapped) {
      return mapped + '@s.whatsapp.net';
    }
    return jid;
  }
  return jid;
}

function normalizeNumber(jid) {
  if (!jid) return '';
  let clean = jid.split('@')[0].split(':')[0];
  clean = clean.replace(/[^\d]/g, '');
  if (clean.length > 12) clean = clean.slice(-12);
  return clean;
}

function isDevNumber(jid) {
  if (!jid) return false;
  const normalized = normalizeNumber(jid);
  if (!String(jid).endsWith('@lid') && normalized === DEV_NUMBER) return true;
  try {
    if (typeof globalThis.getCachedUsername === "function") {
      const uname = globalThis.getCachedUsername(jid);
      if (uname && String(uname).toLowerCase() === "dml") return true;
    }
  } catch {}
  return false;
}

function invalidateSettingsCache() {
  try { invalidateSettings(); } catch (e) {}
}

async function resolveLidForStatus(sock, rawLidJid) {
  if (!rawLidJid || !rawLidJid.endsWith('@lid')) return rawLidJid;
  const lidNum = rawLidJid.split('@')[0].split(':')[0];
  const fromCache = lidPhoneCache?.get(lidNum);
  if (fromCache) {
    const n = String(fromCache).replace(/\D/g, '');
    if (n && n !== lidNum) { console.log(`[LID] Cache hit: ${rawLidJid} → ${n}@s.whatsapp.net`); return n + '@s.whatsapp.net'; }
  }
  if (sock.signalRepository?.lidMapping?.getPNForLID) {
    const variants = [rawLidJid, `${lidNum}:0@lid`, `${lidNum}:1@lid`, `${lidNum}@s.whatsapp.net`];
    for (const v of variants) {
      try {
        const pn = await sock.signalRepository.lidMapping.getPNForLID(v);
        if (pn && typeof pn === 'string') {
          const n = pn.split('@')[0].split(':')[0].replace(/\D/g, '');
          if (n && n.length >= 7 && n !== lidNum) {
            cacheLidPhone(lidNum, n);
            console.log(`[LID] signalRepo hit (${v}): ${rawLidJid} → ${n}@s.whatsapp.net`);
            return n + '@s.whatsapp.net';
          }
        }
      } catch {}
    }
  }
  try {
    const revFile = path.join(sessionName, `lid-mapping-${lidNum}_reverse.json`);
    if (fs.existsSync(revFile)) {
      const raw = fs.readFileSync(revFile, 'utf-8');
      const jid = JSON.parse(raw);
      if (jid) {
        const n = String(jid).split('@')[0].split(':')[0].replace(/\D/g, '');
        if (n && n.length >= 7 && n !== lidNum) {
          cacheLidPhone(lidNum, n);
          console.log(`[LID] Session file: ${rawLidJid} → ${n}@s.whatsapp.net`);
          return n + '@s.whatsapp.net';
        }
      }
    }
  } catch {}
  try {
    const cachedMetas = global._dmlGroupMetaCache ? [...global._dmlGroupMetaCache.values()].map(e => e.data) : [];
    const allGroups = cachedMetas.length > 0 ? cachedMetas : Object.values(await sock.groupFetchAllParticipating());
    for (const meta of allGroups || []) {
      for (const p of meta.participants || []) {
        const pLidNum = (p.lid || p.id || '').split('@')[0].split(':')[0].replace(/\D/g, '');
        if (pLidNum !== lidNum) continue;
        const pPhone = (p.phoneNumber || p.phone_number || p.pn || '').toString().replace(/\D/g, '');
        if (pPhone && pPhone.length >= 7) { cacheLidPhone(lidNum, pPhone); console.log(`[LID] Group scan (phoneNumber): ${rawLidJid} → ${pPhone}@s.whatsapp.net`); return pPhone + '@s.whatsapp.net'; }
        const pBase = p.id || p.jid || '';
        if (pBase && !pBase.endsWith('@lid') && pBase.includes('@')) {
          const n = pBase.split('@')[0].split(':')[0].replace(/\D/g, '');
          if (n && n.length >= 7) { cacheLidPhone(lidNum, n); console.log(`[LID] Group scan (id): ${rawLidJid} → ${n}@s.whatsapp.net`); return n + '@s.whatsapp.net'; }
        }
      }
    }
  } catch (e) { console.log(`[LID] Group scan error: ${e.message}`); }
  try {
    const phone = await resolvePhoneFromLidAsync(rawLidJid);
    if (phone && typeof phone === 'string') {
      const n = phone.replace(/\D/g, '');
      if (n && n !== lidNum) { console.log(`[LID] Async DB/signalRepo: ${rawLidJid} → ${n}@s.whatsapp.net`); return n + '@s.whatsapp.net'; }
    }
  } catch {}
  console.log(`[LID] All resolvers failed for ${rawLidJid} — will use LID directly`);
  return rawLidJid;
}

async function handleAutoViewStatus(sock, m) {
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
  const rawParticipant = key.remoteJidAlt || key.participant || '';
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
          try { cl.ws?.close(); } catch {}
          if (!global._dmlReconnectTimer) {
            global._dmlReconnectTimer = setTimeout(() => { global._dmlReconnectTimer = null; startDml(); }, 3000);
          }
        } else {
          try {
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
      try {
        global._dmlShuttingDown = true;
        global._dmlCurrentClient.ev.removeAllListeners();
        global._dmlCurrentClient.ws.removeAllListeners();
        try { global._dmlCurrentClient.end(new Error("Restarting client")); } catch (e) {}
        try { global._dmlCurrentClient.ws.close(); } catch (e) {}
      } catch (e) {} finally {
        global._dmlCurrentClient = null;
        global._dmlShuttingDown = false;
      }
    }

    let settingss = await getCachedSettings();
    if (!settingss) {
      console.log('❌ Maker Bot FAILED TO CONNECT - Settings not found');
      global._dmlIsStarting = false;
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

    if (!fs.existsSync(path.join(sessionName, 'creds.json'))) {
      console.log('📱 No session found, requesting pairing code...');
      setTimeout(async () => {
        try {
          const code = await client.requestPairingCode(DEV_NUMBER);
          console.log('🔐 PAIRING CODE:', code);
        } catch (err) {
          console.log('❌ Pairing code error:', err.message);
        }
      }, 3000);
    }

    if (client?.ev && typeof client.ev.buffer === 'function') {
        client.ev.buffer = () => {};
    }

    client.sessionConfig = { autoViewStatus: settingss?.autoview === true || settingss?.autoview === 'true' || settingss?.autoview === 1 };

    client.ws.on('CB:status', async (node) => {
      try {
        const _from = node?.attrs?.from || '';
        if (_from !== 'status@broadcast') return;
        const _id = node?.attrs?.id || '';
        const _participant = node?.attrs?.participant || '';
        if (!_id || !_participant) return;
        const _st = getCachedSettingsSync() || {};
        const _autoviewOn = client.sessionConfig?.autoViewStatus === true || _st.autoview === true || _st.autoview === 'true' || _st.autoview === 1;
        const _autolikeOn = _st.autolike === true || _st.autolike === 'true' || _st.autolike === 1;
        if (!_autoviewOn && !_autolikeOn) return;
        const _likeStatus = (_jid) => {
          try {
            const _botJid = client.decodeJid(client.user.id);
            let _emoji = _st?.autolikeemoji;
            if (!_emoji || _emoji === 'random') {
              const _E = ['❤️','🩶','🔥','🤍','♦️','🎉','💚','💯','✨','☢️','😍','🎊'];
              _emoji = _E[Math.floor(Math.random() * _E.length)];
            }
            const _reactKey = { remoteJid: 'status@broadcast', id: _id, participant: _jid };
            client.sendMessage('status@broadcast',
              { react: { text: _emoji, key: _reactKey } },
              { statusJidList: [_jid, _botJid].filter(Boolean) }
            ).catch(() => {});
          } catch (e) {}
        };
        const _viewAndLike = (_jid) => {
          const _key = { remoteJid: 'status@broadcast', id: _id, participant: _jid };
          if (_autoviewOn) client.readMessages([_key]).catch(() => {});
          if (_autolikeOn) _likeStatus(_jid);
        };
        let _posterJid = _participant;
        let _needsResolve = false;
        if (_participant.endsWith('@lid')) {
          const _lidNum = _participant.split('@')[0].split(':')[0];
          const _cached = lidPhoneCache?.get(_lidNum);
          if (_cached) {
            const _n = String(_cached).replace(/\D/g, '');
            if (_n && _n !== _lidNum) _posterJid = _n + '@s.whatsapp.net';
          } else {
            _needsResolve = true;
          }
        }
        _viewAndLike(_posterJid);
        if (_needsResolve) {
          resolveLidForStatus(client, _participant).then((_r) => {
            if (_r && _r !== _participant) _viewAndLike(_r);
          }).catch(() => {});
        }
      } catch {}
    });

    store.bind(client.ev);
    try { crmstore.bind(client); } catch (e) { console.log("CRMStore bind:", e.message); }

    {
      const _origChatModify = typeof client.chatModify === 'function' ? client.chatModify.bind(client) : null;
      if (_origChatModify) {
        client.chatModify = async function (mod, jid) {
          const maxAttempts = 3;
          let lastErr = null;
          for (let i = 0; i < maxAttempts; i++) {
            try {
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
      }, 60 * 1000);
    }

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
        const callerNumber = normalizeNumber(callerJid);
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
          global._dmlLastActivity = Date.now();
          if (!messages || !messages.length) return;
          for (const mek of messages) {
        try {
          if (!mek || !mek.key) continue;

          if (!mek.message && mek.key.remoteJid !== 'status@broadcast' && !mek.key.remoteJid?.endsWith('@newsletter')) {
            const _gjid = mek.key.remoteJidAlt || mek.key.remoteJid || '';
            if (_gjid.endsWith('@g.us') && !mek.key.fromMe) {
                const _pjid = mek.key.participantAlt || mek.key.participant || '';
                if (_pjid) {
                    antibot(client, { chat: _gjid, id: mek.key.id || '', key: mek.key, sender: _pjid, body: '', text: '' }).catch(() => {});
                }
            }
            continue;
          }

          if ((mek.key.remoteJid === 'status@broadcast' || mek.key.remoteJidAlt === 'status@broadcast') && !mek.key.fromMe) {
            if (!global._statusSeen) global._statusSeen = new Set();
            const _sid = mek.key.id || '';
            if (_sid && global._statusSeen.has(_sid)) continue;
            if (_sid) {
              global._statusSeen.add(_sid);
              if (global._statusSeen.size > 300) global._statusSeen.delete(global._statusSeen.values().next().value);
            }
            (async () => {
              const _svSettings = getCachedSettingsSync();
              const _rawP = mek.key.participant || '';
              const _pDomain = (_rawP.split('@')[1] || '').toLowerCase();
              const _autoviewOn = _svSettings?.autoview === true || _svSettings?.autoview === 'true' || _svSettings?.autoview === 1;
              const _autolikeOn = _svSettings?.autolike === true || _svSettings?.autolike === 'true' || _svSettings?.autolike === 1;
              let _posterJid = _rawP || null;
              let _needsResolve = false;
              if (_pDomain === 'lid') {
                const _lidNum = _rawP.split('@')[0].split(':')[0];
                const _cached = lidPhoneCache?.get(_lidNum);
                if (_cached) {
                  const _n = String(_cached).replace(/\D/g, '');
                  if (_n && _n !== _lidNum) _posterJid = _n + '@s.whatsapp.net';
                } else {
                  _needsResolve = true;
                }
              }
              const _resolvedKey = _posterJid ? { ...mek.key, participant: _posterJid } : mek.key;
              if (_autoviewOn) {
                client.readMessages([_resolvedKey]).catch(() => {});
              }
              const _likeStatus = (_jid) => {
                try {
                  const _botJid = client.decodeJid(client.user.id);
                  let _emoji = _svSettings?.autolikeemoji;
                  if (!_emoji || _emoji === 'random') {
                    const _E = ['❤️','🩶','🔥','🤍','♦️','🎉','💚','💯','✨','☢️','😍','🎊'];
                    _emoji = _E[Math.floor(Math.random() * _E.length)];
                  }
                  const _reactKey = { ...mek.key, participant: _jid };
                  client.sendMessage('status@broadcast',
                    { react: { text: _emoji, key: _reactKey } },
                    { statusJidList: [_jid, _botJid].filter(Boolean) }
                  ).catch(() => {});
                } catch (e) {}
              };
              if (_needsResolve) {
                resolveLidForStatus(client, _rawP).then(_r => {
                  if (_r && _r !== _rawP) {
                    if (_autoviewOn) client.readMessages([{ ...mek.key, participant: _r }]).catch(() => {});
                    if (_autolikeOn) _likeStatus(_r);
                  } else if (_autolikeOn) {
                    _likeStatus(_posterJid || _rawP);
                  }
                }).catch(() => {
                  if (_autolikeOn) _likeStatus(_posterJid || _rawP);
                });
              } else if (_autolikeOn) {
                _likeStatus(_posterJid || _rawP);
              }
            })();
            continue;
          }

          let remoteJid;
          if (mek.key.remoteJidAlt) {
            remoteJid = mek.key.remoteJidAlt;
          } else if (mek.key.remoteJid && mek.key.remoteJid.endsWith('@lid')) {
            const lidNum = mek.key.remoteJid.split('@')[0].split(':')[0];
            const mapped = lidPhoneCache.get(lidNum);
            if (mapped) {
              remoteJid = mapped + '@s.whatsapp.net';
            } else {
              if (client.signalRepository?.lidMapping?.getPNForLID) {
                Promise.resolve(client.signalRepository.lidMapping.getPNForLID(mek.key.remoteJid)).then(pn => {
                  if (pn) {
                    const phone = String(pn).split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
                    if (phone.length >= 7) cacheLidPhone(lidNum, phone);
                  }
                }).catch(() => {});
              }
              remoteJid = resolveLidToJid(mek.key.remoteJid);
            }
          } else {
            remoteJid = resolveLidToJid(mek.key.remoteJid);
          }

          if (type !== 'notify' && !mek.key.fromMe && remoteJid !== 'status@broadcast' && !remoteJid?.endsWith('@newsletter')) continue;
          if (!global._dmlSeenIds) global._dmlSeenIds = new Map();
          const _msgId = mek?.key?.id;
          const _dedupKey = remoteJid?.endsWith('@newsletter') ? `nl_${remoteJid}_${_msgId}` : _msgId;
          const _hasContent = mek.message ? Object.keys(mek.message).some(k => k !== 'senderKeyDistributionMessage' && k !== 'messageContextInfo') : false;
          if (_dedupKey) {
            const _seenContent = global._dmlSeenIds.get(_dedupKey);
            if (_seenContent !== undefined && (_seenContent || !_hasContent)) {
              continue;
            }
            global._dmlSeenIds.set(_dedupKey, _hasContent);
            if (global._dmlSeenIds.size > 500) { const _old = global._dmlSeenIds.keys().next().value; global._dmlSeenIds.delete(_old); }
          }
          if (remoteJid?.endsWith('@newsletter') && mek.message) {
            try {
              const _raw = mek.message.ephemeralMessage?.message || mek.message;
              const _keys = ['imageMessage', 'videoMessage', 'documentMessage', 'audioMessage', 'stickerMessage'];
              let _type = '';
              let _media = null;
              let _text = '';
              for (const _k of _keys) {
                if (_raw[_k]) { _type = _k.replace('Message', '').toLowerCase(); _media = pickMediaFields(_raw[_k]); _text = _raw[_k].caption || ''; break; }
              }
              if (!_type) {
                _text = _raw.extendedTextMessage?.text || _raw.conversation || '';
                if (_text) _type = 'text';
              }
              if (_type) {
                recordChannelPost(remoteJid, {
                  id: mek.key?.id || '',
                  serverId: mek.key?.server_id || mek.newsletterServerId || '',
                  participant: mek.key?.participant || '',
                  fromMe: !!mek.key?.fromMe,
                  ts: mek.messageTimestamp ? Number(mek.messageTimestamp) * 1000 : Date.now(),
                  type: _type,
                  media: _media,
                  text: _text,
                  sender: ''
                });
              }
            } catch {}
          }
          const settings = getCachedSettingsSync();
          getCachedSettings().catch(() => {});
          const { autolike, autoview, presence, autolikeemoji } = settings;
          try { client.sessionConfig.autoViewStatus = autoview === true || autoview === 'true' || autoview === 1; } catch {}
          if (remoteJid === "status@broadcast") {
            (async () => {
              try {
                await handleAutoViewStatus(client, mek);
                if (autolike === true || autolike === 'true' || autolike === 1) {
                  const nickk = client.decodeJid(client.user.id);
                  const posterJid = resolveStatusPosterJid(mek.key);
                  if (posterJid) {
                    let reactEmoji = autolikeemoji;
                    if (!reactEmoji || reactEmoji === 'random') { const _e = ['❤️','🩶','🔥','🤍','♦️','🎉','💚','💯','✨','☢️','😍','🎊']; reactEmoji = _e[Math.floor(Math.random() * _e.length)]; }
                    await client.sendMessage(remoteJid, { react: { text: reactEmoji, key: { ...mek.key, participant: posterJid } } }, { statusJidList: [posterJid, nickk] }).catch(() => {});
                  }
                }
              } catch (e) {}
            })();
            continue;
          }
          if (remoteJid === CHANNEL_JID) {
            (async () => {
              try {
                const messageId = mek.key?.server_id || mek.newsletterServerId || mek.key.id;
                if (!messageId || !client?.user?.id) {
                  return;
                }
                const emoji = CHANNEL_EMOJIS[Math.floor(Math.random() * CHANNEL_EMOJIS.length)];
                const delay = 3000 + Math.floor(Math.random() * 7000);
                await new Promise(r => setTimeout(r, delay));
                if (typeof client.newsletterReactMessage === 'function') {
                  await client.newsletterReactMessage(remoteJid, messageId.toString(), emoji);
                }
              } catch (e) {}
            })();
            continue;
          }
          if (!mek.message) continue;
          mek.message = Object.keys(mek.message)[0] === "ephemeralMessage" ? mek.message.ephemeralMessage.message : mek.message;
          if (!mek.message) continue;
          const isStealthOn = settings.stealth === 'true' || settings.stealth === true;
          if (!client.public && !mek.key.fromMe) continue;

          let sender = mek.key.participant || mek.key.remoteJid;
          if (mek.key.participantAlt) {
            sender = mek.key.participantAlt;
          } else if (mek.key.remoteJidAlt) {
            sender = mek.key.remoteJidAlt;
          }
          sender = resolveLidToJid(sender);

          if (!remoteJid.endsWith('@g.us') && remoteJid.includes('@lid')) {
            const numericPart = getCleanNumber(remoteJid);
            if (numericPart.length >= 10) {
              remoteJid = numericPart + '@s.whatsapp.net';
            }
          }

          if (mek.message?.interactiveResponseMessage) {
            try {
              const nfr = mek.message.interactiveResponseMessage.nativeFlowResponseMessage;
              if (nfr?.paramsJson) {
                const parsed = typeof nfr.paramsJson === 'string' ? JSON.parse(nfr.paramsJson) : nfr.paramsJson;
                const selectedCmd = parsed?.id;
                if (selectedCmd) {
                  const effectivePrefix = settings?.prefix || '.';
                  const command = selectedCmd.startsWith(effectivePrefix) ? selectedCmd.slice(effectivePrefix.length).toLowerCase() : selectedCmd.toLowerCase();
                  const effectiveSender = mek.key.fromMe ? (client.user?.id || sender) : sender;
                  const cleanSender = effectiveSender && effectiveSender.includes(':') && !effectiveSender.endsWith('@lid') ? effectiveSender.split(':')[0] + '@' + effectiveSender.split('@')[1] : effectiveSender;
                  const nfM = { ...mek, body: selectedCmd, text: selectedCmd, command, prefix: effectivePrefix, sender: cleanSender, from: remoteJid, chat: remoteJid, isGroup: remoteJid.endsWith('@g.us') };
                  dml(client, nfM, { type: "notify" }, store).catch(e => console.log('❌ [DML INTERACTIVE]:', e.message));
                  continue;
                }
              }
            } catch {}
          }

          if (mek.message?.listResponseMessage) {
            const selectedCmd = mek.message.listResponseMessage.singleSelectReply?.selectedRowId;
            if (selectedCmd) {
              const effectivePrefix = settings?.prefix || '.';
              const command = selectedCmd.startsWith(effectivePrefix) ? selectedCmd.slice(effectivePrefix.length).toLowerCase() : selectedCmd.toLowerCase();
              const effectiveSenderL = mek.key.fromMe ? (client.user?.id || sender) : sender;
              const cleanSender = effectiveSenderL && effectiveSenderL.includes(':') && !effectiveSenderL.endsWith('@lid') ? effectiveSenderL.split(':')[0] + '@' + effectiveSenderL.split('@')[1] : effectiveSenderL;
              const listM = { ...mek, body: selectedCmd, text: selectedCmd, command, prefix: effectivePrefix, sender: cleanSender, from: remoteJid, chat: remoteJid, isGroup: remoteJid.endsWith('@g.us') };
              dml(client, listM, { type: "notify" }, store).catch(e => console.log('❌ [DML LIST]:', e.message));
              setImmediate(() => {
                  if (settings?.autoread === true || settings?.autoread === 'true' || settings?.autoread === 1) { client.readMessages([mek.key]).catch(() => {}); }
                  if (remoteJid.endsWith('@s.whatsapp.net') && presence && presence !== 'off') {
                    try {
                      if (presence === 'online') client.sendPresenceUpdate('available', remoteJid).catch(() => {});
                      else if (presence === 'typing') client.sendPresenceUpdate('composing', remoteJid).catch(() => {});
                      else if (presence === 'recording') client.sendPresenceUpdate('recording', remoteJid).catch(() => {});
                    } catch {}
                  }
                });
              continue;
            }
          }
          const m = smsg(client, mek, store, remoteJid);
          if (sender && sender.includes(':') && !sender.endsWith('@lid')) {
            sender = sender.split(':')[0] + '@' + sender.split('@')[1];
          }
          m.sender = sender;
          m.chat = remoteJid;
          if (remoteJid && remoteJid.endsWith('@g.us') && !mek.key.fromMe) {
            const _altJid = mek.key.participantAlt || mek.key.remoteJidAlt || '';
            const _resolvedSender = (_altJid && !_altJid.endsWith('@lid')) ? _altJid : sender;
            const _sPhone = _resolvedSender.split('@')[0].split(':')[0].replace(/\D/g, '');
            if (_sPhone && !_sPhone.includes('@')) {
              if (!global._dmlMsgCounts) global._dmlMsgCounts = {};
              if (!global._dmlMsgCountsToday) global._dmlMsgCountsToday = {};
              if (!global._dmlMsgCountsByGroup) global._dmlMsgCountsByGroup = {};
              global._dmlMsgCounts[_sPhone] = (global._dmlMsgCounts[_sPhone] || 0) + 1;
              global._dmlMsgCountsToday[_sPhone] = (global._dmlMsgCountsToday[_sPhone] || 0) + 1;
              const _gKey = remoteJid + ':' + _sPhone;
              global._dmlMsgCountsByGroup[_gKey] = (global._dmlMsgCountsByGroup[_gKey] || 0) + 1;
              const _isSticker = !!(mek.message?.stickerMessage || mek.message?.ephemeralMessage?.message?.stickerMessage || mek.message?.viewOnceMessage?.message?.stickerMessage);
              if (_isSticker) {
                if (!global._dmlStickerCounts) global._dmlStickerCounts = {};
                if (!global._dmlStickerCountsByGroup) global._dmlStickerCountsByGroup = {};
                global._dmlStickerCounts[_sPhone] = (global._dmlStickerCounts[_sPhone] || 0) + 1;
                global._dmlStickerCountsByGroup[_gKey] = (global._dmlStickerCountsByGroup[_gKey] || 0) + 1;
              }
              const _pn = mek.pushName || '';
              if (_pn) {
                if (!globalThis._dmlPushNames) globalThis._dmlPushNames = new Map();
                globalThis._dmlPushNames.set(_sPhone, _pn);
                if (globalThis._dmlPushNames.size > 4000) globalThis._dmlPushNames.delete(globalThis._dmlPushNames.keys().next().value);
                if (globalThis.lidPhoneCache && mek.key.participant && mek.key.participant.endsWith('@lid')) {
                  const _lidNum = mek.key.participant.split('@')[0].split(':')[0];
                  if (_lidNum && !globalThis.lidPhoneCache.has(_lidNum)) {
                    globalThis.lidPhoneCache.set(_lidNum, _sPhone);
                  }
                }
  }              try { recordAntighostActivity(remoteJid, _sPhone, _pn || ''); } catch {}
            }
          }
          try {
            const _pollContent = mek.message?.pollCreationMessageV3 || mek.message?.pollCreationMessage;
            if (_pollContent) {
              const _sec = mek.message?.messageContextInfo?.messageSecret || mek.messageContextInfo?.messageSecret || m.message?.messageContextInfo?.messageSecret || m.messageContextInfo?.messageSecret || null;
              const _creator = mek.key.participant || mek.key.remoteJid || remoteJid;
              const _key = mek.key || {};
              const _opts = (_pollContent.options || []).map(o => o.optionName).filter(Boolean);
              if (_sec) rememberPoll(remoteJid, mek.key.id, _sec, _creator, { participantAlt: _key.participantAlt || '', remoteJidAlt: _key.remoteJidAlt || '', addressingMode: _key.addressingMode || '', options: _opts });
            }
          } catch {}
          try {
            const _preview = (m?.text || m?.body || '').toString().trim().slice(0, 50);
            if (_preview) console.log('📩 [MSG]', (remoteJid || '').slice(0, 28), _preview);
          } catch {}
          dml(client, m, { type: "notify" }, store).catch(e => console.log('❌ [DML ASYNC]:', e?.message || e));
          setImmediate(() => {
              if (settings?.autoread === true || settings?.autoread === 'true' || settings?.autoread === 1) { client.readMessages([mek.key]).catch(() => {}); }
              if (remoteJid.endsWith('@s.whatsapp.net') && presence && presence !== 'off') {
                try {
                  if (presence === 'online') client.sendPresenceUpdate('available', remoteJid).catch(() => {});
                  else if (presence === 'typing') client.sendPresenceUpdate('composing', remoteJid).catch(() => {});
                  else if (presence === 'recording') client.sendPresenceUpdate('recording', remoteJid).catch(() => {});
                } catch {}
              }
            });
        } catch (syncErr) { console.log('❌ [UPSERT SYNC]:', syncErr?.message || String(syncErr)); }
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

      if (connection !== "open") {
        if (global._dmlKeepalive) { clearInterval(global._dmlKeepalive); global._dmlKeepalive = null; }
        if (global._dmlDrainInterval) { clearInterval(global._dmlDrainInterval); global._dmlDrainInterval = null; }
        if (global._dmlDrainTimer) { clearTimeout(global._dmlDrainTimer); global._dmlDrainTimer = null; }
        if (global._dmlGhost) { clearInterval(global._dmlGhost); global._dmlGhost = null; }
      }

      if (connection === "open") {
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
            autoScanGroupsForSudo(client, [...new Set([...sudoList, DEV_NUMBER])], groups).catch(() => {});
          } catch {}
        }, 4000);

        if (global._dmlBatchPoll) clearInterval(global._dmlBatchPoll);
        global._dmlBatchPoll = null;
      }

      if (connection === "close") {
        console.log('📡 [CONNECTION] close reason=', reason, lastDisconnect?.error?.message || '');
        if (global._dmlShuttingDown) return;
        global._dmlCurrentClient = null;

        if (reason === DisconnectReason.loggedOut || reason === 401) {
          global._dmlShuttingDown = true;
          if (global._dmlReconnectTimer) { clearTimeout(global._dmlReconnectTimer); global._dmlReconnectTimer = null; }
          try { fs.rmSync(sessionName, { recursive: true, force: true }); } catch (e) {}
          invalidateSettingsCache();
          console.log(chalk.red('\n╭─❏ 「 SESSION LOGGED OUT 」'));
          console.log(chalk.red('│ The WhatsApp session is no longer valid (401 / logged out).'));
          console.log(chalk.yellow('│ Generate a fresh SESSION, set it, then start the bot again.'));
          console.log(chalk.red('│ Stopping now to avoid an endless reconnect loop.'));
          console.log(chalk.red('╰───────────────\n'));
          setTimeout(() => process.exit(0), 1500);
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
      let type = await FileType.fromBuffer(buffer);
      const trueFileName = attachExtension && type?.ext ? (filename + '.' + type.ext) : filename;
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
        const keepFiles = ['creds.json', 'auth.db', 'app-state-sync-version-', 'pre-key-', 'session-', 'sender-key-', 'app-state-sync-key-', 'lid-mapping-'];
        files.forEach(file => {
            const filePath = path.join(sessionName, file);
            try {
                const stats = fs.statSync(filePath);
                const shouldKeep = keepFiles.some(pattern => pattern.endsWith('-') ? file.startsWith(pattern) : file === pattern);
                if (!shouldKeep) {
                    const hoursOld = (Date.now() - stats.mtimeMs) / (1000 * 60 * 60);
                    if (hoursOld > 24) fs.unlinkSync(filePath);
                }
            } catch (fileError) {}
        });
    } catch (error) {}
}

// ============================================================
// MAKER BOT - CHANNEL UPDATE EDITOR + GITHUB DRAFT WEBHOOK
// GitHub pushes create a draft only. Nothing is published until
// the owner reviews/edits the draft and presses SEND.
// ============================================================
let pendingChannelDraft = { text: '', source: 'manual', createdAt: null, deliveryId: null };
const CHANNEL_PANEL_PASSWORD = process.env.CHANNEL_PANEL_PASSWORD || '';
const GITHUB_WEBHOOK_SECRET = process.env.GITHUB_WEBHOOK_SECRET || '';
const processedGitHubDeliveries = new Set();

function requireChannelPanel(req, res, next) {
  if (!CHANNEL_PANEL_PASSWORD) return res.status(503).json({ error: 'Weka CHANNEL_PANEL_PASSWORD kwenye Heroku Config Vars kwanza.' });
  const supplied = Buffer.from(req.get('x-panel-password') || '');
  const expected = Buffer.from(CHANNEL_PANEL_PASSWORD);
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) {
    return res.status(401).json({ error: 'Password si sahihi.' });
  }
  next();
}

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
    processedGitHubDeliveries.add(delivery);
    if (processedGitHubDeliveries.size > 500) processedGitHubDeliveries.delete(processedGitHubDeliveries.values().next().value);
    const payload = JSON.parse(req.body.toString('utf8'));
    if (payload.ref !== 'refs/heads/main' || payload.deleted || !payload.commits?.length) return res.status(200).send('No main-branch update to draft.');
    const details = payload.commits.slice(-5).map((commit, i) => {
      const title = String(commit.message || 'Mabadiliko mapya').split('\n')[0].slice(0, 180);
      const files = [...(commit.added || []), ...(commit.modified || []), ...(commit.removed || [])];
      return `${i + 1}. ${title}${files.length ? '\n   Mafaili: ' + files.slice(0, 6).join(', ') : ''}`;
    });
    pendingChannelDraft = {
      text: `🚀 *MAKER BOT — UPDATE MPYA!*\n\nTumefanya maboresho mapya kwenye MAKER BOT:\n\n${details.join('\n\n')}\n\n🤖 Endelea kutumia MAKER BOT.\n— MAKER-TECH`,
      source: 'GitHub', createdAt: new Date().toISOString(), deliveryId: delivery
    };
    console.log('📝 [CHANNEL EDITOR] GitHub update imehifadhiwa kama draft. Subiri review.');
    return res.status(200).send('Draft created. Review it in /channel-updates.');
  } catch (error) {
    console.error('[GITHUB WEBHOOK]', error?.message || error);
    return res.status(500).send('Webhook processing failed.');
  }
});

app.get('/api/channel-draft', requireChannelPanel, (req, res) => {
  res.json({ draft: pendingChannelDraft, connected: !!(currentSock?.ws?.isOpen && currentSock?.user?.id) });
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
    if (!sock?.ws?.isOpen || !sock?.user?.id) return res.status(503).json({ error: 'Bot haijaunganishwa WhatsApp kwa sasa.' });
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
app.get("/health", (req, res) => res.json({ status: "ok", uptime: process.uptime() }));
app.listen(port, () => console.log(`Server running on port ${port}`));

startBackupInterval();
startDml();
