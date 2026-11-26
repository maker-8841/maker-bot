import makeWASocket, { DisconnectReason, initAuthCreds, BufferJSON } from '@whiskeysockets/baileys';
import QRCode from 'qrcode';
import { Boom } from '@hapi/boom';
import { dispatchCommand } from '../core/plugins.js';

export class BaileysManager {
  constructor({ store, io, plugins, logger = console }) {
    this.store = store; this.io = io; this.plugins = plugins; this.logger = logger;
    this.sockets = new Map(); this.pending = new Map(); this.stopping = false;
  }
  emit(bot, event, data) { this.io?.to(`customer:${bot.customer_id}`).emit('bot:update', { botId: bot.id, event, ...data }); }
  async authState(botId) {
    const credsJson = await this.store.getAuthCreds(botId);
    const creds = credsJson ? JSON.parse(credsJson, BufferJSON.reviver) : initAuthCreds();
    return {
      state: { creds, keys: {
        get: async (type, ids) => this.store.getAuthKeys(botId, type, ids),
        set: async data => this.store.setAuthKeys(botId, data),
      } },
      saveCreds: async () => this.store.updateBotInternal(botId, { auth_creds: JSON.stringify(creds, BufferJSON.replacer) }),
    };
  }
  async connect(bot, { phoneNumber } = {}) {
    if (this.sockets.has(bot.id)) { try { this.sockets.get(bot.id).end(undefined); } catch {} }
    const { state, saveCreds } = await this.authState(bot.id);
    await this.store.updateBotInternal(bot.id, { status: 'connecting' });
    await this.store.log(bot.id, 'info', 'Account owner initiated WhatsApp connection');
    const socket = makeWASocket({ auth: state, printQRInTerminal: false, browser: ['MAKER BOT', 'Chrome', '1.0.0'] });
    this.sockets.set(bot.id, socket); socket.ev.on('creds.update', saveCreds);
    socket.ev.on('connection.update', async update => {
      const { connection, qr, lastDisconnect } = update;
      if (qr) {
        const dataUrl = await QRCode.toDataURL(qr).catch(() => null);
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
        await this.store.log(bot.id, 'warn', `Connection closed (${statusCode ?? 'unknown'})`);
        this.emit(bot, 'disconnected', { reconnecting: !loggedOut });
        if (!loggedOut && !this.stopping) setTimeout(() => this.connect(bot).catch(error => this.logger.error(error)), 2000);
      }
    });
    socket.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify') return;
      for (const message of messages ?? []) await this.onMessage(bot, socket, message).catch(error => this.logger.error('Message handler failed', error));
    });
    if (phoneNumber && !state.creds.registered) {
      const normalized = phoneNumber.replace(/\D/g, '');
      if (normalized.length < 8 || normalized.length > 15) throw new Error('Use an international phone number');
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
    const reply = await dispatchCommand({ text, prefix, registry: this.plugins, context: {
      registry: this.plugins, prefix, sender: jid, isOwner: jid.split('@')[0] === String(bot.phone_number || ''),
      botName: bot.name, version: process.env.npm_package_version || '3.0.0', runtime: `${Math.floor(process.uptime())} seconds`, socket, bot, message,
    } });
    if (reply) await socket.sendMessage(jid, { text: String(reply).slice(0, 4000) }, { quoted: message });
  }
  async getPairing(botId) {
    const item = this.pending.get(botId);
    if (!item || item.expiresAt < Date.now()) { this.pending.delete(botId); return null; }
    return { qrDataUrl: item.dataUrl, pairingCode: item.pairingCode, expiresAt: new Date(item.expiresAt).toISOString() };
  }
  async disconnect(botId, logout = false) {
    const socket = this.sockets.get(botId);
    if (socket) { if (logout) await socket.logout(); else socket.end(undefined); this.sockets.delete(botId); }
    this.pending.delete(botId);
    await this.store.updateBotInternal(botId, { status: logout ? 'logged_out' : 'disconnected' });
  }
  async reconnect(bot) { return this.connect(bot); }
  async restore() {
    this.stopping = false;
    for (const bot of await this.store.listActiveBots()) this.connect(bot).catch(error => this.logger.error(`Restore failed for ${bot.id}`, error));
  }
  async stop() { this.stopping = true; for (const socket of this.sockets.values()) try { socket.end(undefined); } catch {} this.sockets.clear(); }
}
