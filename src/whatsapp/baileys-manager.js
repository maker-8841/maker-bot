import makeWASocket, { DisconnectReason, initAuthCreds, BufferJSON } from '@whiskeysockets/baileys';
import QRCode from 'qrcode';
import { Boom } from '@hapi/boom';
import { dispatchCommand } from '../core/plugins.js';

/**
 * Baileys connector for explicitly owner-initiated accounts. Auth data is stored
 * encrypted by the provided PostgreSQL store and never returned from API routes.
 */
export class BaileysManager {
  constructor({ store, io, plugins, logger = console }) {
    this.store = store;
    this.io = io;
    this.plugins = plugins;
    this.logger = logger;
    this.sockets = new Map();
    this.pending = new Map();
  }

  emit(bot, event, data) {
    this.io?.to(`customer:${bot.customer_id}`).emit('bot:update', { botId: bot.id, event, ...data });
  }

  async authState(botId) {
    let credsJson = await this.store.getAuthCreds(botId);
    const creds = credsJson ? JSON.parse(credsJson, BufferJSON.reviver) : initAuthCreds();
    const keys = {
      get: async (type, ids) => this.store.getAuthKeys(botId, type, ids),
      set: async data => this.store.setAuthKeys(botId, data),
    };
    return {
      state: { creds, keys },
      saveCreds: async () => this.store.updateBotInternal(botId, { auth_creds: JSON.stringify(creds, BufferJSON.replacer) }),
    };
  }

  async connect(bot, { phoneNumber } = {}) {
    const existing = this.sockets.get(bot.id);
    if (existing) {
      try { existing.end(undefined); } catch {}
      this.sockets.delete(bot.id);
    }
    const { state, saveCreds } = await this.authState(bot.id);
    await this.store.updateBotInternal(bot.id, { status: 'connecting' });
    await this.store.log(bot.id, 'info', 'Owner initiated WhatsApp connection');

    const socket = makeWASocket({ auth: state, printQRInTerminal: false, browser: ['MAKER BOT', 'Chrome', '1.0.0'] });
    this.sockets.set(bot.id, socket);
    socket.ev.on('creds.update', saveCreds);
    socket.ev.on('connection.update', async update => {
      const { connection, qr, lastDisconnect } = update;
      if (qr) {
        const dataUrl = await QRCode.toDataURL(qr).catch(error => {
          this.logger.error('QR render failed', error);
          return null;
        });
        this.pending.set(bot.id, { qr, dataUrl, expiresAt: Date.now() + 60_000 });
        this.emit(bot, 'qr', { qrDataUrl: dataUrl, expiresAt: new Date(Date.now() + 60_000).toISOString() });
        await this.store.updateBotInternal(bot.id, { status: 'pairing' });
      }
      if (connection === 'open') {
        this.pending.delete(bot.id);
        const phone = socket.user?.id?.split(':')[0]?.split('@')[0] ?? phoneNumber ?? null;
        await this.store.updateBotInternal(bot.id, { status: 'connected', phone_number: phone });
        await this.store.log(bot.id, 'info', 'WhatsApp connection established');
        this.emit(bot, 'connected', { phoneNumber: phone });
      }
      if (connection === 'close') {
        const statusCode = new Boom(lastDisconnect?.error)?.output?.statusCode;
        const loggedOut = statusCode === DisconnectReason.loggedOut;
        this.sockets.delete(bot.id);
        await this.store.updateBotInternal(bot.id, { status: loggedOut ? 'logged_out' : 'disconnected' });
        await this.store.log(bot.id, 'warn', `WhatsApp connection closed (${statusCode ?? 'unknown'})`);
        this.emit(bot, 'disconnected', { reconnecting: !loggedOut });
        if (!loggedOut && this.sockets.get(bot.id) !== socket) return;
        if (!loggedOut && !this.stopping) setTimeout(() => this.connect(bot).catch(error => this.logger.error(error)), 2_000);
      }
    });
    socket.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify') return;
      for (const message of messages ?? []) await this.onMessage(bot, socket, message).catch(error => this.logger.error('message handler failed', error));
    });

    if (phoneNumber && !state.creds.registered) {
      const normalized = phoneNumber.replace(/\D/g, '');
      if (normalized.length < 8 || normalized.length > 15) throw new Error('Provide the account owner phone number in international format');
      const code = await socket.requestPairingCode(normalized);
      this.pending.set(bot.id, { pairingCode: code, expiresAt: Date.now() + 60_000 });
      this.emit(bot, 'pairing_code', { code, expiresAt: new Date(Date.now() + 60_000).toISOString() });
      await this.store.updateBotInternal(bot.id, { status: 'pairing' });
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
    const context = {
      registry: this.plugins,
      prefix,
      sender: jid,
      isOwner: jid.split('@')[0] === String(bot.phone_number ?? ''),
      botName: bot.name,
      version: process.env.npm_package_version ?? '3.0.0',
      runtime: `${Math.floor(process.uptime())} seconds`,
      socket,
      bot,
      message,
    };
    const reply = await dispatchCommand({ text, prefix, registry: this.plugins, context });
    if (reply) await socket.sendMessage(jid, { text: String(reply).slice(0, 4000) }, { quoted: message });
  }

  async getPairing(botId) {
    const item = this.pending.get(botId);
    if (!item || item.expiresAt < Date.now()) {
      this.pending.delete(botId);
      return null;
    }
    return { qrDataUrl: item.dataUrl, pairingCode: item.pairingCode, expiresAt: new Date(item.expiresAt).toISOString() };
  }

  async disconnect(botId, logout = false) {
    const socket = this.sockets.get(botId);
    if (socket) {
      if (logout) await socket.logout();
      else socket.end(undefined);
      this.sockets.delete(botId);
    }
    this.pending.delete(botId);
    await this.store.updateBotInternal(botId, { status: logout ? 'logged_out' : 'disconnected' });
    await this.store.log(botId, 'info', logout ? 'Owner logged out WhatsApp account' : 'Owner disconnected bot');
  }

  async reconnect(bot) { return this.connect(bot); }

  async restore() {
    this.stopping = false;
    const bots = await this.store.listActiveBots();
    for (const bot of bots) this.connect(bot).catch(error => this.logger.error(`restore failed for ${bot.id}`, error));
  }

  async stop() {
    this.stopping = true;
    for (const [id, socket] of this.sockets) {
      try { socket.end(undefined); } catch {}
      this.sockets.delete(id);
    }
  }
}
