import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { encryptSessionValue, decryptSessionValue, hashApiKey, validateSessionEncryptionKey } from '../src/security/crypto.js';
import { dispatchCommand, loadPlugins } from '../src/core/plugins.js';

test('encrypted session envelope detects tampering and rejects invalid key configuration', () => {
  const previous = process.env.SESSION_ENCRYPTION_KEY;
  process.env.SESSION_ENCRYPTION_KEY = crypto.randomBytes(32).toString('base64');
  try {
    validateSessionEncryptionKey();
    const encrypted = encryptSessionValue('owner-authorized-session');
    assert.equal(decryptSessionValue(encrypted), 'owner-authorized-session');
    const [iv, tag] = encrypted.split('.');
    assert.throws(() => decryptSessionValue(`${iv}.${tag}.dGFtcGVyZWQ=`));
    process.env.SESSION_ENCRYPTION_KEY = 'invalid';
    assert.throws(() => validateSessionEncryptionKey());
  } finally { if (previous === undefined) delete process.env.SESSION_ENCRYPTION_KEY; else process.env.SESSION_ENCRYPTION_KEY = previous; }
});

test('customer API keys are stored as hashes', () => {
  assert.notEqual(hashApiKey('mb_example'), 'mb_example');
  assert.equal(hashApiKey('mb_example').length, 64);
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
