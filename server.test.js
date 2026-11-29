import test from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../src/server.js';

async function withServer(fn) {
  const server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  try { await fn(`http://127.0.0.1:${server.address().port}`); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

test('health endpoint reports Baileys engine and storage readiness', () => withServer(async base => {
  const response = await fetch(`${base}/health`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.engine, 'baileys');
  assert.equal(typeof body.storage, 'boolean');
  assert.ok(body.commands > 0);
}));

test('dashboard route serves session UI', () => withServer(async base => {
  const response = await fetch(`${base}/dashboard`);
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Anza QR/);
  assert.match(html, /Socket.IO/);
}));

test('plugin endpoint exposes command metadata, not secrets', () => withServer(async base => {
  const response = await fetch(`${base}/api/plugins`);
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.ok(data.commands.some(command => command.name === 'ping'));
  assert.equal(JSON.stringify(data).includes('SESSION_ENCRYPTION_KEY'), false);
}));

test('bot endpoints reject missing storage or API key', () => withServer(async base => {
  const response = await fetch(`${base}/api/bots`);
  assert.ok([401, 503].includes(response.status));
}));
