import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { app, verifyMetaSignature } from '../src/server.js';
import { dispatchCommand, loadPlugins } from '../src/core/plugins.js';

async function withServer(fn) {
  const server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  try { await fn(`http://127.0.0.1:${server.address().port}`); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

test('health route and command count are available', () => withServer(async base => {
  const response = await fetch(`${base}/health`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.name, 'MAKER BOT');
  assert.ok(body.commands > 0);
}));

test('dashboard route is available', () => withServer(async base => {
  const response = await fetch(`${base}/dashboard`);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /MAKER BOT/);
}));

test('dashboard API does not expose secrets', () => withServer(async base => {
  const body = await (await fetch(`${base}/api/dashboard`)).json();
  assert.equal(typeof body.configuration.whatsappToken, 'boolean');
  assert.equal(JSON.stringify(body).includes(process.env.WHATSAPP_TOKEN ?? ''), false);
}));

test('Meta signature verification validates HMAC and rejects missing secret', () => {
  const raw = Buffer.from('{}');
  const signature = `sha256=${crypto.createHmac('sha256', 'secret').update(raw).digest('hex')}`;
  assert.equal(verifyMetaSignature(raw, signature, 'secret'), true);
  assert.equal(verifyMetaSignature(raw, signature, ''), false);
  assert.equal(verifyMetaSignature(raw, 'sha256=invalid', 'secret'), false);
});

test('plugins are discovered and command aliases dispatch', async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'maker-plugins-'));
  try {
    await writeFile(path.join(temp, 'one.js'), `export default {name:'test',commands:[{name:'hello',aliases:['hi'],execute:async ({args})=>'hello '+args.join(' ')}]}`);
    const { registry, errors } = await loadPlugins(temp);
    assert.equal(errors.length, 0);
    assert.equal(await dispatchCommand({ text: '!hi world', prefix: '!', registry, context: {} }), 'hello world');
    assert.equal(await dispatchCommand({ text: 'not a command', prefix: '!', registry, context: {} }), null);
  } finally { await rm(temp, { recursive: true, force: true }); }
});

test('a broken plugin does not prevent other plugins loading', async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'maker-plugins-'));
  try {
    await writeFile(path.join(temp, 'broken.js'), 'throw new Error("bad plugin")');
    await writeFile(path.join(temp, 'good.js'), `export default {name:'good',commands:[{name:'ok',execute:async ()=>'ok'}]}`);
    const { registry, errors } = await loadPlugins(temp);
    assert.ok(registry.has('ok'));
    assert.equal(errors.length, 1);
  } finally { await rm(temp, { recursive: true, force: true }); }
});
