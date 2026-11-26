import makeWASocket, { DisconnectReason, initAuthCreds, BufferJSON } from '@whiskeysockets/baileys';
import QRCode from 'qrcode';
import { Boom } from '@hapi/boom';
import { dispatchCommand } from '../core/plugins.js';

export class BaileysManager {
  constructor({ store, io, plugins, logger = console }) {
    this.store = store; this.io = io; this.plugins = plugins; this.logger = logger;
    this.sockets = new Map(); this.pending = new Map(); this.generations = new Map(); this.stopping = false;
  }
  emit(bot, event, payload = {}) {
    this.io?.to(`customer:${bot.customer_id}`).emit('bot:update', { botId: bot.id, sessionId: bot.id, event, ...payload });
  }
  async authState(botId) {
    const serialized = await this.store.getAuthCreds(botId);
    const creds = serialized ? JSON.parse(serialized, BufferJSON.reviver) : initAuthCreds();
    return {
      state: { creds, keys: {
        get: (type, ids) => this.store.getAuthKeys(botId, type, ids),
        set: data => this.store.setAuthKeys(botId, data),
      } },
      saveCreds: () => this.store.updateBotInternal(botId, { auth_creds: JSON.stringify(creds, BufferJSON.replacer) }),
    };
  }
  async connect(bot, { phoneNumber } = {}) {
    const normalized = phoneNumber ? phoneNumber.replace(/\D/g, '') : null;
    if (normalized && (normalized.length < 8 || normalized.length > 15)) throw new Error('Use an account-owner number in international format');
    const old = this.sockets.get(bot.id);
    if (old) { this.generations.set(bot.id, (this.generations.get(bot.id) ?? 0) + 1); old.end(undefined); this.sockets.delete(bot.id); }
    const generation = (this.generations.get(bot.id) ?? 0) + 1;
    this.generations.set(bot.id, generation); this.stopping = false;
    const { state, saveCreds } = await this.authState(bot.id);
    if (normalized && state.creds.registered) throw new Error('This session is already registered; disconnect/logout it before requesting a new pairing code');
    await this.store.updateBotInternal(bot.id, { status: 'connecting' });
    await this.store.log(bot.id, 'info', 'Account owner initiated connection');
    const socket = makeWASocket({ auth: state, printQRInTerminal: false, browser: ['MAKER BOT', 'Chrome', '1.0.0'] });
    this.sockets.set(bot.id, socket);
    socket.ev.on('creds.update', () => saveCreds().catch(error => this.logger.error('Credential persistence failed', error)));
    socket.ev.on('connection.update', async update => {
      if (this.generations.get(bot.id) !== generation) return;
      try {
        const { connection, qr, lastDisconnect } = update;
        if (qr) {
          const qrDataUrl = await QRCode.toDataURL(qr);
          const expiresAt = Date.now() + 60_000;
          this.pending.set(bot.id, { qrDataUrl, expiresAt });
          await this.store.updateBotInternal(bot.id, { status: 'pairing' });
          this.emit(bot, 'qr', { qrDataUrl, expiresAt: new Date(expiresAt).toISOString() });
        }
        if (connection === 'open') {
          this.pending.delete(bot.id);
          const accountNumber = socket.user?.id?.split(':')[0]?.split('@')[0] ?? normalized ?? null;
          await this.store.updateBotInternal(bot.id, { status: 'connected', phone_number: accountNumber });
          await this.store.log(bot.id, 'info', 'WhatsApp connection established');
          this.emit(bot, 'connected', { phoneNumber: accountNumber });
        }
        if (connection === 'close') {
          const statusCode = new Boom(lastDisconnect?.error)?.output?.statusCode;
          const loggedOut = statusCode === DisconnectReason.loggedOut;
          if (this.sockets.get(bot.id) === socket) this.sockets.delete(bot.id);
          await this.store.updateBotInternal(bot.id, { status: loggedOut ? 'logged_out' : 'disconnected' });
          await this.store.log(bot.id, loggedOut ? 'warn' : 'info', `Connection closed (${statusCode ?? 'unknown'})`);
          this.pending.delete(bot.id);
          this.emit(bot, 'disconnected', { reconnecting: !loggedOut });
          if (!loggedOut && !this.stopping && this.generations.get(bot.id) === generation) setTimeout(() => {
            if (!this.stopping && this.generations.get(bot.id) === generation) this.connect(bot).catch(error => this.logger.error('Reconnect failed', error));
          }, 2000);
        }
      } catch (error) { this.logger.error('Connection update failed', error); }
    });
    socket.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify' || this.generations.get(bot.id) !== generation) return;
      for (const message of messages ?? []) await this.onMessage(bot, socket, message).catch(error => this.logger.error('Command handling failed', error));
    });
    if (normalized) {
      const code = await socket.requestPairingCode(normalized);
      const expiresAt = Date.now() + 60_000;
      this.pending.set(bot.id, { pairingCode: code, expiresAt });
      await this.store.updateBotInternal(bot.id, { status: 'pairing' });
      this.emit(bot, 'pairing_code', { code, expiresAt: new Date(expiresAt).toISOString() });
      return { status: 'pairing', pairingCode: code };
    }
    return { status: 'connecting' };
  }
  async onMessage(bot, socket, message) {
    if (!message?.message || message.key?.fromMe) return;
    const jid = message.key?.remoteJid;
    const text = message.message.conversation ?? message.message.extendedTextMessage?.text ?? '';
    if (!jid || !text) return;
    const prefix = process.env.COMMAND_PREFIX || '!';
    const senderNumber = jid.split('@')[0].split(':')[0];
    const reply = await dispatchCommand({ text, prefix, registry: this.plugins, context: {
      registry: this.plugins, prefix, sender: jid, isOwner: senderNumber === String(bot.phone_number ?? ''),
      botName: bot.name, version: process.env.npm_package_version ?? '3.0.0', runtime: `${Math.floor(process.uptime())} seconds`, socket, bot, message,
    } });
    if (reply) await socket.sendMessage(jid, { text: String(reply).slice(0, 4000) }, { quoted: message });
  }
  async getPairing(botId) {
    const data = this.pending.get(botId);
    if (!data || data.expiresAt <= Date.now()) { this.pending.delete(botId); return null; }
    return { qrDataUrl: data.qrDataUrl ?? null, pairingCode: data.pairingCode ?? null, expiresAt: new Date(data.expiresAt).toISOString() };
  }
  async disconnect(botId, logout = false) {
    this.generations.set(botId, (this.generations.get(botId) ?? 0) + 1);
    const socket = this.sockets.get(botId); this.sockets.delete(botId); this.pending.delete(botId);
    if (socket) { if (logout) await socket.logout(); else socket.end(undefined); }
    await this.store.updateBotInternal(botId, { status: logout ? 'logged_out' : 'disconnected' });
    await this.store.log(botId, 'info', logout ? 'Owner logged out the account' : 'Owner disconnected the session');
  }
  async reconnect(bot) { return this.connect(bot); }
  async restore() {
    this.stopping = false;
    for (const bot of await this.store.listActiveBots()) this.connect(bot).catch(error => this.logger.error(`Restore failed for ${bot.id}`, error));
  }
  async stop() {
    this.stopping = true;
    for (const [botId, socket] of this.sockets) { this.generations.set(botId, (this.generations.get(botId) ?? 0) + 1); socket.end(undefined); }
    this.sockets.clear();
  }
}
