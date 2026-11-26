import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { encryptSessionValue, decryptSessionValue, hashApiKey } from '../src/security/crypto.js';
import { dispatchCommand, loadPlugins } from '../src/core/plugins.js';

test('session values encrypt and decrypt', () => {
  const old = process.env.SESSION_ENCRYPTION_KEY;
  process.env.SESSION_ENCRYPTION_KEY = crypto.randomBytes(32).toString('base64');
  try {
    const encrypted = encryptSessionValue('authorized-session');
    assert.notEqual(encrypted, 'authorized-session');
    assert.equal(decryptSessionValue(encrypted), 'authorized-session');
  } finally { if (old === undefined) delete process.env.SESSION_ENCRYPTION_KEY; else process.env.SESSION_ENCRYPTION_KEY = old; }
});

test('API keys are hashed', () => {
  assert.notEqual(hashApiKey('mb_example'), 'mb_example');
  assert.equal(hashApiKey('mb_example').length, 64);
});

test('nested plugins and aliases work', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'maker-plugins-'));
  try {
    await import('node:fs/promises').then(({ mkdir }) => mkdir(path.join(dir, 'general')));
    await writeFile(path.join(dir, 'general', 'hello.js'), `export default {name:'general',commands:[{name:'hello',aliases:['hi'],execute:async ({args})=>'hello '+args.join(' ')}]}`);
    const { registry, errors } = await loadPlugins(dir);
    assert.equal(errors.length, 0);
    assert.equal(await dispatchCommand({ text: '!hi world', prefix: '!', registry, context: {} }), 'hello world');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('owner permission is enforced', async () => {
  const registry = new Map([['secret', { name: 'secret', permission: 'owner', execute: async () => 'ok' }]]);
  assert.match(await dispatchCommand({ text: '!secret', registry, context: { isOwner: false } }), /restricted/);
  assert.equal(await dispatchCommand({ text: '!secret', registry, context: { isOwner: true } }), 'ok');
});
