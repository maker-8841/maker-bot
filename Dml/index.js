const {
    default: dmlConnect,
    useMultiFileAuthState,
    DisconnectReason,
    makeInMemoryStore,
    downloadContentFromMessage,
    jidDecode,
    proto,
    getContentType,
    makeCacheableSignalKeyStore,
    Browsers,
    generateWAMessageContent,
    generateWAMessageFromContent,
  } = require("@whiskeysockets/baileys");
  const pino = require("pino");
  const { Boom } = require("@hapi/boom");
  const fs = require("fs");
  const FileType = require("file-type");
  const { exec, spawn, execSync } = require("child_process");
  const axios = require("axios");
  const chalk = require("chalk");
  const express = require("express");
  const QRCode = require("qrcode");
  const app = express();
  global._dmlLatestQR = null;
  const port = process.env.PORT || 10000;
  const PhoneNumber = require("awesome-phonenumber");
  const { imageToWebp, videoToWebp, writeExifImg, writeExifVid } = require('../lib/exif');
  const { isUrl, generateMessageTag, getBuffer, getSizeMedia, fetchJson, sleep } = require('../lib/botFunctions');
  const store = makeInMemoryStore({ logger: pino().child({ level: "silent", stream: "store" }) });
  const authenticationn = require('../Auth/auth.js');
  require('../Functions/cleanup');
  const { smsg } = require('../Handler/smsg');
  const { getBannedUsers, banUser, db } = require("../Database/config");
  const { restoreFromGist, startBackupInterval } = require('../lib/dbBackup');
  const { getCachedSettings, getCachedSettingsSync, invalidateSettings } = require('../lib/settingsCache');
  const { botname } = require('../Env/settings');
  const { DateTime } = require('luxon');
  const { commands, totalCommands } = require('../Handler/commandHandler');
  const path = require('path');
  const sessionName = path.join(__dirname, 'Session');
  if (!fs.existsSync(sessionName)) {
    fs.mkdirSync(sessionName, { recursive: true });
  }
  const groupEvents = require("../Handler/eventHandler");
  const connectionHandler = require('../Handler/connectionHandler');
  const CHANNEL_JID = '120363403958418756@newsletter';
  const CHANNEL_EMOJIS = ['❤️', '🔥', '👍🏻', '✨', '🌚', '🗿', '😮'];
  process.on("unhandledRejection", (reason) => {
    const msg = reason?.message || String(reason || '');
    // Baileys protocol noise — do not spam logs
    if (/bad-request|rate-overlimit|not-authorized|forbidden|timed out|Timeout|Connection Closed|closed|ECONNRESET|socket hang up|No sessions|item-not-found|conflict/i.test(msg)) {
      return;
    }
    console.log('❌ [UNHANDLED REJECTION]:', msg);
  });
  process.on("uncaughtException", (error) => {
    const msg = error?.message || String(error || '');
    if (/bad-request|rate-overlimit|not-authorized|ECONNRESET|socket hang up/i.test(msg)) return;
    console.log('❌ [UNCAUGHT EXCEPTION]:', msg);
  });
  // Baileys often rejects then attaches .catch on next tick → Node emits this warning
  process.on("warning", (w) => {
    if (w && w.name === "PromiseRejectionHandledWarning") return;
    if (w && /ExperimentalWarning|DEP0/i.test(String(w))) return;
  });
  function invalidateSettingsCache() {
    try { invalidateSettings(); } catch (e) {}
  }
  function cleanupSessionFiles() {
    try {
      if (!fs.existsSync(sessionName)) return;
      const files = fs.readdirSync(sessionName);
      const keepFiles = ['creds.json', 'app-state-sync-version.json', 'pre-key-', 'session-', 'sender-key-', 'app-state-sync-key-'];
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
  async function handleAutoViewStatus(sock, m) {
    if (!sock?.sessionConfig?.autoViewStatus) return;
    if (!m?.key) return;
    if (m.key.remoteJid !== 'status@broadcast') return;
    const isLid = m.key.addressingMode === 'lid';
    const resolvedKey = isLid ? { ...m.key, participant: m.key.remoteJidAlt || m.key.participant } : m.key;
    try { await sock.readMessages([resolvedKey]); } catch (err) {}
  }
  function resolveStatusPosterJid(key = {}) {
    const rawParticipant = key.remoteJidAlt || key.participant || '';
    if (!rawParticipant) return '';
    const decoded = rawParticipant.split('@');
    const user = (decoded[0] || '').split(':')[0];
    const server = decoded[1] || '';
    if (!user) return '';
    if (server === 'lid') return user + '@s.whatsapp.net';
    return user + '@' + server;
  }
  let cleanupInterval = null;
  let autobioInterval = null;
  let storeWriteInterval = null;
  let memoryCheckInterval = null;
  let processedCallsInterval = null;
  let watchdogInterval = null;
  if (global._dmlLastActivity === undefined) global._dmlLastActivity = Date.now();
  if (global._dmlCurrentClient === undefined) global._dmlCurrentClient = null;
  if (global._dmlIsStarting === undefined) global._dmlIsStarting = false;
  if (global._dmlReconnectTimer === undefined) global._dmlReconnectTimer = null;
  if (global._dmlShuttingDown === undefined) global._dmlShuttingDown = false;
  async function startDml() {
    if (global._dmlIsStarting) return;
    global._dmlIsStarting = true;
    try {
      if (process.env.FORCE_NEW_SESSION === 'true' || process.env.FORCE_NEW_SESSION === '1') {
        console.log('🧹 FORCE_NEW_SESSION active — expecting clean QR pairing');
      }
      if (!fs.existsSync(sessionName)) fs.mkdirSync(sessionName, { recursive: true });
      await authenticationn();
      // Ensure dir still exists after possible wipe
      if (!fs.existsSync(sessionName)) fs.mkdirSync(sessionName, { recursive: true });
      await restoreFromGist(db).catch(e => console.log('❌ [DB RESTORE]:', e.message));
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
        console.log('❌ Maker-Bot FAILED TO CONNECT - Settings not found');
        global._dmlIsStarting = false;
        return;
      }
      const { autobio } = settingss;
      let version;
      try {
          const _vCtrl = new AbortController();
          const _vTimer = setTimeout(() => _vCtrl.abort(), 8000);
          const _vResp = await fetch('https://raw.githubusercontent.com/WhiskeySockets/Baileys/master/packages/baileys/src/Defaults/baileys-version.json', { signal: _vCtrl.signal });
          clearTimeout(_vTimer);
          if (!_vResp.ok) throw new Error('HTTP ' + _vResp.status);
          version = (await _vResp.json()).version;
          if (!Array.isArray(version) || version.length < 3) throw new Error('bad version');
          console.log('✅ [VERSION] Using Baileys version', version.join('.'));
      } catch (_ve) {
          version = [2, 3000, 1056491763];
          if (!global._dmlVersionWarned) {
            console.log('⚠️ [VERSION] Failed to fetch Baileys version, using fallback:', version.join('.'), String(_ve && _ve.message || _ve));
            global._dmlVersionWarned = true;
          }
      }
      console.log('🔑 [AUTH] Loading multi-file auth state from', sessionName);
      const { saveCreds, state } = await useMultiFileAuthState(sessionName);
      console.log('🔑 [AUTH] Creds loaded, registered=', !!(state && state.creds && state.creds.registered), 'me=', state && state.creds && state.creds.me && state.creds.me.id);
      if (state && state.creds && !state.creds.myAppStateKeyId) {
        state.creds.myAppStateKeyId = 'dml-' + Date.now().toString(16);
        try { await saveCreds(); } catch (_) {}
      }
      console.log('🚀 [START] Creating Baileys socket...');
      const client = dmlConnect({
        printQRInTerminal: false,
        syncFullHistory: false,
        markOnlineOnConnect: !(settingss.presence === 'offline' || settingss.presence === 'unavailable'),
        connectTimeoutMs: 30000,
        userDevicesCache: new Map(),
        defaultQueryTimeoutMs: 15000,
        keepAliveIntervalMs: 15000,
        generateHighQualityLinkPreview: true,
        emitOwnEvents: true,
        fireInitQueries: true,
        retryRequestDelayMs: 1500,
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
        browser: Browsers.macOS("Chrome"),
        logger: pino({ level: 'silent' }),
        auth: {
          creds: state.creds,
          keys: makeCacheableSignalKeyStore(state.keys, pino().child({ level: "silent", stream: 'store' }))
        }
      });
      if (client?.ev && typeof client.ev.buffer === 'function') {
          client.ev.buffer = () => {};
      }
      client.sessionConfig = { autoViewStatus: settingss?.autoview === true || settingss?.autoview === 'true' };
      global._dmlCurrentClient = client;
      store.bind(client.ev);
      if (!client.pinMessage) {
        client.pinMessage = async (jid, messageKey, type) => {
          const { jidNormalizedUser } = require('@whiskeysockets/baileys');
          const pinType = type === undefined ? 1 : type;
          const durations = { 1: '604800', 2: '86400', 3: '2592000' };
          const isPinning = pinType !== 0;
          const duration = durations[pinType] || '604800';
          const tag = isPinning ? 'add' : 'remove';
          const msgId = (typeof messageKey === 'string') ? messageKey : (messageKey.id || '');
          const itemAttrs = { id: msgId };
          if (isPinning) {
            const rawSender = (typeof messageKey === 'object') ? (messageKey.participant || (messageKey.fromMe ? (client.user?.id || jid) : messageKey.remoteJid)) : jid;
            itemAttrs.sender = jidNormalizedUser(rawSender || jid);
            itemAttrs.type = duration;
          }
          await client.query({ tag: 'iq', attrs: { to: jid, xmlns: 'w:g:2', type: 'set' }, content: [{ tag: 'pin', attrs: { v: '2' }, content: [{ tag, attrs: itemAttrs }] }] });
        };
      }
      if (!client.clearChatMessages) client.clearChatMessages = (jid, lastMsg) => client.chatModify({ clearChat: { lastMsg: lastMsg || {} } }, jid);
      if (!client.updateCallPrivacy) {
        client.updateCallPrivacy = async (value) => {
          const { S_WHATSAPP_NET } = require('@whiskeysockets/baileys');
          await client.query({ tag: 'iq', attrs: { xmlns: 'privacy', to: S_WHATSAPP_NET, type: 'set' }, content: [{ tag: 'privacy', attrs: {}, content: [{ tag: 'category', attrs: { name: 'calladd', value } }] }] });
        };
      }
      if (!client.updateMessagesPrivacy) {
        client.updateMessagesPrivacy = async (value) => {
          const { S_WHATSAPP_NET } = require('@whiskeysockets/baileys');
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
          (async () => {
            try {
              const date = new Date();
              const statusText = `${botname} is active 24/7 | ${date.toLocaleString('en-US', { timeZone: 'Africa/Nairobi' })}`;
              await client.updateProfileStatus(statusText);
            } catch (e) {}
          })();
        }, 15 * 60 * 1000); // every 15 min — avoids WhatsApp rate limits
      }
      const processedCalls = new Set();
      processedCallsInterval = setInterval(() => { processedCalls.clear(); }, 10 * 60 * 1000);
      client.ws.on('CB:call', async (json) => {
        try {
          const settingszs = await getCachedSettings();
          if (!settingszs?.anticall) return;
          const callId = json.content?.[0]?.attrs?.['call-id'];
          const callerJid = json.content?.[0]?.attrs?.['call-creator'];
          if (!callId || !callerJid) return;
          if (callerJid.endsWith('@g.us')) return;
          const callerNumber = callerJid.replace(/[@.a-z]/g, "");
          if (processedCalls.has(callId)) return;
          processedCalls.add(callId);
          const fakeQuoted = { key: { participant: '0@s.whatsapp.net', remoteJid: '0@s.whatsapp.net', id: callId }, message: { conversation: "Verified" }, contextInfo: { mentionedJid: [callerJid], forwardingScore: 999, isForwarded: true } };
          await client.rejectCall(callId, callerJid);
          await client.sendMessage(callerJid, { text: "> Calling without permission is highly prohibited ⚠️!" }, { quoted: fakeQuoted });
          const bannedUsers = await getBannedUsers();
          if (!bannedUsers.includes(callerNumber)) await banUser(callerNumber);
        } catch (callError) {}
      });
      client.ev.on("messages.upsert", async ({ messages, type }) => {
          try {
            global._dmlLastActivity = Date.now();
            if (!messages || !messages.length) return;
            const mek = messages[0];
            if (!mek || !mek.key || !mek.message) return;
            const remoteJid = mek.key.remoteJid;
            if (!remoteJid || remoteJid.endsWith('@lid')) return;
            const ts = mek?.messageTimestamp;
            const tsN = ts ? (typeof ts === 'object' ? Number(ts.low||0)+Number(ts.high||0)*4294967296 : Number(ts)) : 0;
            if (tsN && tsN < (Math.floor(Date.now() / 1000) - 300)) return;
            if (!global._dmlSeenIds) global._dmlSeenIds = new Set();
            const _msgId = mek?.key?.id;
            if (_msgId) {
              if (global._dmlSeenIds.has(_msgId)) return;
              global._dmlSeenIds.add(_msgId);
              if (global._dmlSeenIds.size > 500) { const _old = global._dmlSeenIds.values().next().value; global._dmlSeenIds.delete(_old); }
            }
            const settings = getCachedSettingsSync();
            getCachedSettings().catch(() => {});
            const { autolike, autoview, presence, autolikeemoji } = settings;
            try { client.sessionConfig.autoViewStatus = autoview === true || autoview === 'true'; } catch {}
            if (remoteJid === "status@broadcast") {
              (async () => {
                try {
                  await handleAutoViewStatus(client, mek);
                  if (autolike === true || autolike === 'true') {
                    const nickk = client.decodeJid(client.user.id);
                    const posterJid = resolveStatusPosterJid(mek.key);
                    if (posterJid) {
                      let reactEmoji = autolikeemoji || '❤️';
                      if (reactEmoji === 'random') { const _e = ['❤️','🩶','🔥','🤍','♦️','🎉','💚','💯','✨','☢️']; reactEmoji = _e[Math.floor(Math.random() * _e.length)]; }
                      await client.sendMessage(remoteJid, { react: { text: reactEmoji, key: { ...mek.key, participant: posterJid } } }, { statusJidList: [posterJid, nickk] }).catch(() => {});
                    }
                  }
                } catch (e) {}
              })();
              return;
            }
            if (remoteJid === CHANNEL_JID) {
              (async () => {
                try {
                  const messageId = mek.newsletterServerId || mek.key.id;
                  if (!messageId || !client?.user?.id) return;
                  const emoji = CHANNEL_EMOJIS[Math.floor(Math.random() * CHANNEL_EMOJIS.length)];
                  await new Promise(r => setTimeout(r, 3000 + Math.floor(Math.random() * 7000)));
                  if (typeof client.newsletterReactMessage === 'function') {
                    await client.newsletterReactMessage(remoteJid, messageId.toString(), emoji).catch(() => {});
                  } else {
                    await client.sendMessage(remoteJid, { react: { text: emoji, key: mek.key } }).catch(() => {});
                  }
                } catch (e) {}
              })();
              return;
            }
            mek.message = Object.keys(mek.message)[0] === "ephemeralMessage" ? mek.message.ephemeralMessage.message : mek.message;
            if (!mek.message) return;
            const isStealthOn = settings.stealth === 'true' || settings.stealth === true;
            if (isStealthOn) return;
            // Fire-and-forget read + presence (do not block command path)
            setImmediate(() => {
              (async () => {
                try { await client.readMessages([mek.key]); } catch {}
                if (!remoteJid.endsWith('@s.whatsapp.net') || !presence) return;
                try {
                  if (presence === 'typing') await client.sendPresenceUpdate("composing", remoteJid);
                  else if (presence === 'recording') await client.sendPresenceUpdate("recording", remoteJid);
                  else if (presence === 'online') await client.sendPresenceUpdate("available", remoteJid);
                } catch {}
              })();
            });
            if (!client.public && !mek.key.fromMe) return;
            if (mek.message?.listResponseMessage) {
              const selectedCmd = mek.message.listResponseMessage.singleSelectReply?.selectedRowId;
              if (selectedCmd) {
                const effectivePrefix = settings?.prefix || '.';
                const command = selectedCmd.startsWith(effectivePrefix) ? selectedCmd.slice(effectivePrefix.length).toLowerCase() : selectedCmd.toLowerCase();
                const listM = { ...mek, body: selectedCmd, text: selectedCmd, command, prefix: effectivePrefix, sender: mek.key.remoteJid, from: mek.key.remoteJid, chat: mek.key.remoteJid, isGroup: mek.key.remoteJid.endsWith('@g.us') };
                require("./daudi")(client, listM, { type: "notify" }, store).catch(e => console.log('❌ [DML LIST]:', e.message));
                return;
              }
            }
            const m = smsg(client, mek, store);
            require("./daudi")(client, m, { type: "notify" }, store).catch(e => console.log('❌ [DML ASYNC]:', e.message));
          } catch (syncErr) { console.log('❌ [UPSERT SYNC]:', syncErr?.message || String(syncErr)); }
        });
      client.ev.on("messages.update", (updates) => {
        Promise.all(updates.map(async (update) => {
          try {
            if (update.key && update.key.remoteJid === "status@broadcast" && update.update?.messageStubType === 1) {
              const settings = await getCachedSettings();
              client.sessionConfig.autoViewStatus = settings?.autoview === true || settings?.autoview === 'true';
              handleAutoViewStatus(client, { key: update.key }).catch(() => {});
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
      client.serializeM = (m) => smsg(client, m, store);
      client.ev.on("group-participants.update", async (m) => {
        try { groupEvents(client, m, null); } catch (error) {}
      });
      let reconnectAttempts = 0;
      const maxReconnectAttempts = 15;
      const baseReconnectDelay = 2000;
      client.ev.on("connection.update", async (update) => {
        const { connection, lastDisconnect, qr } = update;
        if (qr) {
          global._dmlLatestQR = qr;
          console.log('📱 [CONNECTION] QR received (scan needed — session may be invalid)');
          console.log('🔗 Open your Heroku app URL + /qr to scan the QR code');
        } else if (connection === "open") {
          global._dmlLatestQR = null;
        }
        if (connection) console.log('📡 [CONNECTION] state =', connection);
        if (lastDisconnect?.error) console.log('📡 [CONNECTION] lastDisconnect =', lastDisconnect.error?.message || lastDisconnect.error, 'status=', new Boom(lastDisconnect.error).output?.statusCode);
        const reason = lastDisconnect?.error ? new Boom(lastDisconnect.error).output.statusCode : null;
        if (connection !== "open") {
          if (global._dmlKeepalive) { clearInterval(global._dmlKeepalive); global._dmlKeepalive = null; }
          if (global._dmlDrainInterval) { clearInterval(global._dmlDrainInterval); global._dmlDrainInterval = null; }
          if (global._dmlDrainTimer) { clearTimeout(global._dmlDrainTimer); global._dmlDrainTimer = null; }
          if (global._dmlGhost) { clearInterval(global._dmlGhost); global._dmlGhost = null; }
      }
      if (connection === "open") {
          global._dmlSessionTs = Math.floor(Date.now() / 1000);
          global._dmlSeenIds = new Set();
          global._dmlRealTime = false;
          reconnectAttempts = 0;
          global._dmlLastActivity = Date.now();
          console.log(chalk.green(`\n   ╔═✦「 `) + chalk.bold.cyan(`Maker-Bot`) + chalk.green(` 」✦═╗`));
          console.log(chalk.green(`> ───≫ `) + chalk.yellow(`🚀 Started Successfully`) + chalk.green(`<<───`));
          console.log(chalk.green(`> `) + chalk.white(`\`々\` 𝐒𝐭𝐚𝐭𝐮𝐬 : `) + chalk.green(`Started Successfully`));
          console.log(chalk.green(`> `) + chalk.white(`\`々\` 𝐌𝐨𝐝𝐞 : `) + chalk.cyan(`${settingss.mode || 'public'}`));
          console.log(chalk.green(`╚═✦══════════════✦═╝\n   `));
          global._dmlConnectTime = Date.now();
              if (global._dmlDrainTimer) clearTimeout(global._dmlDrainTimer);
          if (global._dmlDrainInterval) clearInterval(global._dmlDrainInterval);
          const _drainBuf = () => { try { if (typeof client.ev.flush === 'function') client.ev.flush(true); } catch {} };
          global._dmlDrainTimer = setTimeout(_drainBuf, 3000);
          global._dmlDrainInterval = setInterval(() => { try { if (client.ws && client.ws.isOpen) client.ws.socket?.ping?.(); } catch {} }, 20 * 1000);
          if (global._dmlKeepalive) clearInterval(global._dmlKeepalive);
          global._dmlKeepalive = null;
          if (global._dmlGhost) clearInterval(global._dmlGhost);
  if (client.ws && typeof client.ws.on === 'function') {
                client.ws.on('close', () => {
                    console.log('🔌 [WS CLOSE] WebSocket closed');
                    if (!global._dmlShuttingDown && !global._dmlReconnectTimer) {
                        global._dmlReconnectTimer = setTimeout(() => { global._dmlReconnectTimer = null; startDml(); }, 3000);
                    }
                });
  client.ws.on('CB:ib', (node) => {
                    const child = (node?.content || []).map(c => c?.tag).join(',');
                });
            }
            setTimeout(async () => {
                try {
                    await client.query({ tag: 'iq', attrs: { to: 's.whatsapp.net', xmlns: 'passive', type: 'set' }, content: [{ tag: 'active', attrs: {} }] });
                } catch (e) {
                }
            }, 4000);
            let _initDone = false;
            setTimeout(() => { _initDone = true; }, 8000);
            if (global._dmlBatchPoll) clearInterval(global._dmlBatchPoll);
          global._dmlBatchPoll = null;
  }
        if (connection === "close") {
          if (global._dmlShuttingDown) return;
          global._dmlCurrentClient = null;
          if (reason === DisconnectReason.loggedOut || reason === 401) {
            try { fs.rmSync(sessionName, { recursive: true, force: true }); } catch (e) {}
            invalidateSettingsCache();
            if (!global._dmlReconnectTimer) global._dmlReconnectTimer = setTimeout(() => { global._dmlReconnectTimer = null; startDml(); }, 2000);
            return;
          }
          if (reason === DisconnectReason.connectionClosed || reason === DisconnectReason.connectionLost || reason === DisconnectReason.timedOut || reason === 408 || reason === 503 || reason === 500 || reason === 515) {
            const delay = Math.min(baseReconnectDelay * Math.pow(1.5, reconnectAttempts), 30000);
            reconnectAttempts++;
            if (!global._dmlReconnectTimer) global._dmlReconnectTimer = setTimeout(() => { global._dmlReconnectTimer = null; startDml(); }, delay);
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
      client.sendText = (jid, text, quoted = "", options) => client.sendMessage(jid, { text, ...options }, { quoted }).catch(() => null);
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
      console.log('✅ [START] Socket created, waiting for connection.update...');
      global._dmlIsStarting = false;
    } catch (error) {
      console.log('❌ [START DML ERROR]:', error);
      global._dmlCurrentClient = null;
      global._dmlIsStarting = false;
      if (!global._dmlReconnectTimer) global._dmlReconnectTimer = setTimeout(() => { global._dmlReconnectTimer = null; startDml(); }, 5000);
    }
  }

  // QR pairing endpoints
  app.get("/qr", async (req, res) => {
    try {
      if (!global._dmlLatestQR) {
        return res.status(404).send(`<!DOCTYPE html><html><head><title>Maker-Bot QR</title>
        <style>body{font-family:system-ui;background:#0a1a2f;color:#e0e7ff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center}
        .box{background:rgba(30,58,138,0.9);padding:2rem;border-radius:12px;border:1px solid #00bcd4}</style></head>
        <body><div class="box"><h1>No QR available</h1>
        <p>The bot is either already connected or still starting.<br>
        Check Heroku logs or restart the dyno if you need to re-pair.</p>
        <p><a href="/" style="color:#00bcd4">Home</a> · <a href="/health" style="color:#00bcd4">Health</a></p>
        </div></body></html>`);
      }
      const dataUrl = await QRCode.toDataURL(global._dmlLatestQR, { width: 320, margin: 2 });
      res.send(`<!DOCTYPE html><html><head><title>Maker-Bot - Scan QR</title>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <style>body{font-family:system-ui;background:#0a1a2f;color:#e0e7ff;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;text-align:center}
        .box{background:rgba(30,58,138,0.95);padding:2rem;border-radius:16px;border:2px solid #00bcd4;box-shadow:0 0 30px rgba(0,188,212,0.3)}
        img{border-radius:8px;background:white;padding:12px} h1{color:#00bcd4;margin-top:0}
        p{opacity:0.9;line-height:1.5}</style></head>
        <body><div class="box">
          <h1>Scan to link Maker-Bot</h1>
          <img src="${dataUrl}" alt="WhatsApp QR Code" />
          <p>Open WhatsApp → Linked Devices → Link a Device<br>and scan this QR code.</p>
          <p style="font-size:0.85rem;opacity:0.7">Keep your phone online after scanning.</p>
        </div>
        <script>setTimeout(()=>location.reload(), 25000)</script>
        </body></html>`);
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });
  app.get("/qr.json", (req, res) => {
    if (!global._dmlLatestQR) return res.status(404).json({ qr: null, message: "No QR available" });
    res.json({ qr: global._dmlLatestQR });
  });

  app.use(express.static('public'));
  app.get("/", (req, res) => { res.sendFile(path.join(__dirname, 'public', 'index.html')); });
  app.get("/health", (req, res) => res.json({ status: "ok", uptime: process.uptime() }));
  app.listen(port, () => console.log(`Server running on port ${port}`));
  startBackupInterval(db);
  startDml();
  module.exports = { startDml, invalidateSettingsCache };
  let file = require.resolve(__filename);
  fs.watchFile(file, () => {
    fs.unwatchFile(file);
    console.log(chalk.redBright(`Update ${__filename} — restarting...`));
    process.exit(0);
  });
  
