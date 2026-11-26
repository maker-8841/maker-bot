import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { encryptSessionValue, decryptSessionValue, hashApiKey, validateSessionEncryptionKey } from '../src/security/crypto.js';

test('AES-GCM session storage detects tampering and requires 32-byte key', () => {
  const previous = process.env.SESSION_ENCRYPTION_KEY;
  process.env.SESSION_ENCRYPTION_KEY = crypto.randomBytes(32).toString('base64');
  try {
    validateSessionEncryptionKey();
    const envelope = encryptSessionValue('session-secret');
    assert.equal(decryptSessionValue(envelope), 'session-secret');
    const [iv, tag] = envelope.split('.');
    assert.throws(() => decryptSessionValue(`${iv}.${tag}.dGFtcGVyZWQ=`));
    process.env.SESSION_ENCRYPTION_KEY = 'invalid';
    assert.throws(validateSessionEncryptionKey);
  } finally { if (previous === undefined) delete process.env.SESSION_ENCRYPTION_KEY; else process.env.SESSION_ENCRYPTION_KEY = previous; }
});

test('API keys are hashed before persistence', () => {
  assert.notEqual(hashApiKey('mb_example'), 'mb_example');
  assert.equal(hashApiKey('mb_example').length, 64);
});
