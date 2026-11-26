import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { encryptSessionValue, decryptSessionValue, hashApiKey } from '../src/security/crypto.js';
import { dispatchCommand, loadPlugins } from '../src/core/plugins.js';

test('encrypted session envelope detects tampering', () => {
  const previous = process.env.SESSION_ENCRYPTION_KEY;
  process.env.SESSION_ENCRYPTION_KEY = crypto.randomBytes(32).toString('base64');
  try {
    const encrypted = encryptSessionValue('owner-authorized-session');
    assert.equal(decryptSessionValue(encrypted), 'owner-authorized-session');
    const [iv, tag, body] = encrypted.split('.');
    assert.throws(() => decryptSessionValue(`${iv}.${tag}.${Buffer.from('tampered').toString('base64')}`));
  } finally { if (previous === undefined) delete process.env.SESSION_ENCRYPTION_KEY; else process.env.SESSION_ENCRYPTION_KEY = previous; }
});

test('customer API keys are stored as hashes', () => {
  const key = 'mb_example';
  assert.notEqual(hashApiKey(key), key);
  assert.equal(hashApiKey(key).length, 64);
});

test('nested plugins support aliases and isolate malformed files', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'maker-plugin-test-'));
  try {
    await mkdir(path.join(directory, 'general'));
    await writeFile(path.join(directory, 'general', 'commands.js'), `export default {name:'general',commands:[{name:'hello',aliases:['hi'],execute:async ({args})=>'hello '+args.join(' ')}]}`);
    await writeFile(path.join(directory, 'broken.js'), 'throw new Error("bad plugin")');
    const { registry, errors } = await loadPlugins(directory);
    assert.equal(errors.length, 1);
    assert.equal(await dispatchCommand({ text: '!hi world', prefix: '!', registry }), 'hello world');
    assert.equal(await dispatchCommand({ text: 'plain text', prefix: '!', registry }), null);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
