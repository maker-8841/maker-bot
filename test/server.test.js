import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { app, verifyMetaSignature } from '../src/server.js';

async function withServer(fn) {
  const server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  const port = server.address().port;
  try { await fn(`http://127.0.0.1:${port}`); } finally { await new Promise(resolve => server.close(resolve)); }
}

test('health route is available', () => withServer(async base => {
  const response = await fetch(`${base}/health`);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).name, 'MAKER BOT');
}));

test('dashboard route is available', () => withServer(async base => {
  const response = await fetch(`${base}/dashboard`);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /MAKER BOT/);
}));

test('dashboard API exposes configuration without exposing secrets', () => withServer(async base => {
  const response = await fetch(`${base}/api/dashboard`);
  const body = await response.json();
  assert.equal('whatsappToken' in body.configuration, true);
  assert.equal(JSON.stringify(body).includes(process.env.WHATSAPP_TOKEN ?? ''), false);
}));

test('Meta signature verification validates the HMAC', () => {
  const raw = Buffer.from('{}');
  const valid = `sha256=${crypto.createHmac('sha256', 'secret').update(raw).digest('hex')}`;
  assert.equal(verifyMetaSignature(raw, valid, 'secret'), true);
  assert.equal(verifyMetaSignature(raw, 'sha256=invalid', 'secret'), false);
});
