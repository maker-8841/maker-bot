import test from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../src/server.js';

async function withServer(fn) {
  const server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  try { await fn(`http://127.0.0.1:${server.address().port}`); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

test('health route identifies current engine and configuration availability', () => withServer(async base => {
  const response = await fetch(`${base}/health`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.name, 'MAKER BOT');
  assert.equal(body.engine, 'baileys');
  assert.equal(typeof body.storage, 'boolean');
  assert.ok(body.commands > 0);
}));

test('dashboard route serves existing UI', () => withServer(async base => {
  const response = await fetch(`${base}/dashboard`);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /MAKER BOT/);
}));

test('plugin endpoint returns discovered commands without credentials', () => withServer(async base => {
  const response = await fetch(`${base}/api/plugins`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.ok(body.commands.some(command => command.name === 'ping'));
  assert.equal(JSON.stringify(body).includes(process.env.SESSION_ENCRYPTION_KEY ?? 'secret-value'), false);
}));

test('customer routes require configured storage and authentication', () => withServer(async base => {
  const response = await fetch(`${base}/api/bots`);
  assert.ok([401, 503].includes(response.status));
}));
