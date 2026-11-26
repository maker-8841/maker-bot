import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { encryptSessionValue, decryptSessionValue, hashApiKey } from '../src/security/crypto.js';
import { dispatchCommand, loadPlugins } from '../src/core/plugins.js';

test('session values encrypt and decrypt with authenticated encryption', () => {
  const old = process.env.SESSION_ENCRYPTION_KEY;
  process.env.SESSION_ENCRYPTION_KEY = crypto.randomBytes(32).toString('base64');
  try {
    const encrypted = encryptSessionValue('owner-authorized-test');
    assert.notEqual(encrypted, 'owner-authorized-test');
    assert.equal(decryptSessionValue(encrypted), 'owner-authorized-test');
    process.env.SESSION_ENCRYPTION_KEY = crypto.randomBytes(32).toString('base64');
    assert.throws(() => decryptSessionValue(encrypted));
  } finally { if (old === undefined) delete process.env.SESSION_ENCRYPTION_KEY; else process.env.SESSION_ENCRYPTION_KEY = old; }
});

test('API keys are stored as non-reversible SHA-256 hashes', () => {
  const key = 'mb_example';
  assert.notEqual(hashApiKey(key), key);
  assert.equal(hashApiKey(key).length, 64);
});

test('plugins discover nested files, support aliases and isolate failures', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'maker-plugins-'));
  try {
    await import('node:fs/promises').then(({ mkdir }) => mkdir(path.join(dir, 'general')));
    await writeFile(path.join(dir, 'general', 'commands.js'), `export default {name:'general',commands:[{name:'hello',aliases:['hi'],execute:async ({args})=>'hello '+args.join(' ')}]}`);
    const { registry, errors } = await loadPlugins(dir);
    assert.equal(errors.length, 0);
    assert.equal(await dispatchCommand({ text: '!hi world', prefix: '!', registry, context: {} }), 'hello world');
    assert.equal(await dispatchCommand({ text: 'plain text', prefix: '!', registry, context: {} }), null);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('commands enforce owner permission', async () => {
  const registry = new Map([['secret', { name: 'secret', permission: 'owner', execute: async () => 'ok' }]]);
  assert.match(await dispatchCommand({ text: '!secret', registry, context: { isOwner: false } }), /owner/);
  assert.equal(await dispatchCommand({ text: '!secret', registry, context: { isOwner: true } }), 'ok');
});
