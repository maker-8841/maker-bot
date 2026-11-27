import test from 'node:test';
import assert from 'node:assert/strict';
import { BaileysManager } from '../src/whatsapp/baileys-manager.js';

test('incoming ordinary WhatsApp text gets a real reply through session socket', async () => {
  const sent = [];
  const manager = new BaileysManager({ store: {}, io: null, plugins: new Map(), logger: { error() {} } });
  const socket = { sendMessage: async (...args) => sent.push(args) };
  const message = { key: { remoteJid: '255700000000@s.whatsapp.net' }, message: { conversation: 'Habari bot' } };
  await manager.onMessage({ id: 'bot-id', customer_id: 'customer-id', name: 'MAKER' , phone_number: '255700000001' }, socket, message);
  assert.equal(sent.length, 1);
  assert.match(sent[0][1].text, /Ujumbe wako umepokelewa/);
  assert.equal(sent[0][0], message.key.remoteJid);
});

test('incoming messages with commands are dispatched to the plugin', async () => {
  const sent = [];
  const plugins = new Map([['hello', { name: 'hello', execute: async () => 'Hello from plugin' }]]);
  const manager = new BaileysManager({ store: {}, io: null, plugins, logger: { error() {} } });
  await manager.onMessage({ id: 'bot-id', customer_id: 'customer-id', name: 'MAKER', phone_number: '255700000001' },
    { sendMessage: async (...args) => sent.push(args) },
    { key: { remoteJid: '255700000000@s.whatsapp.net' }, message: { conversation: '!hello' } });
  assert.equal(sent[0][1].text, 'Hello from plugin');
});
