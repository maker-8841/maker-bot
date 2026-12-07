'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { normalizePhoneNumber, newSessionId, newImportToken, tokenDigest, matchesToken, isSessionId } = require('./utils');
const { app, records, publicRecord, persist } = require('../server');

test('validates international phone numbers without accepting unexpected characters', () => {
  assert.equal(normalizePhoneNumber('+254 712-345-678'), '254712345678');
  assert.equal(normalizePhoneNumber('123456'), '123456');
  assert.equal(normalizePhoneNumber('12345'), null);
  assert.equal(normalizePhoneNumber('1234567890123456'), null);
  assert.equal(normalizePhoneNumber('254abc712345'), null);
  assert.equal(normalizePhoneNumber(254712345678), null);
});

test('uses unguessable UUID session IDs and import tokens', () => {
  const id = newSessionId();
  const token = newImportToken();
  assert.equal(isSessionId(id), true);
  assert.equal(isSessionId('../creds.json'), false);
  assert.equal(matchesToken(token, tokenDigest(token)), true);
  assert.equal(matchesToken(`${token}x`, tokenDigest(token)), false);
  assert.ok(token.length >= 40);
});

test('public status projection uses an allowlist and excludes import secrets', () => {
  const token = 'sensitive-plaintext-token';
  const result = publicRecord({
    sessionId: newSessionId(), status: 'pairing', method: 'code', connected: false,
    importToken: token, importTokenDigest: tokenDigest(token), authPath: '/private',
    phoneNumber: '15551234567', unexpectedFutureSecret: token,
  });
  assert.equal(Object.hasOwn(result, 'importToken'), false);
  assert.equal(Object.hasOwn(result, 'importTokenDigest'), false);
  assert.equal(Object.hasOwn(result, 'authPath'), false);
  assert.equal(Object.hasOwn(result, 'phoneNumber'), false);
  assert.equal(JSON.stringify(result).includes(token), false);
});

test('GET /api/status/:sessionId never returns importToken or other internal fields', async t => {
  const id = newSessionId();
  const token = 'status-secret-token';
  records.set(id, {
    sessionId: id, status: 'pairing', method: 'qr', connected: false,
    importToken: token, importTokenDigest: tokenDigest(token), authPath: '/private',
    phoneNumber: '15551234567',
  });
  const server = app.listen(0);
  t.after(() => {
    records.delete(id);
    server.close();
  });
  await new Promise(resolve => server.once('listening', resolve));
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/status/${id}`);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(Object.hasOwn(body, 'importToken'), false);
  assert.equal(Object.hasOwn(body, 'importTokenDigest'), false);
  assert.equal(Object.hasOwn(body, 'authPath'), false);
  assert.equal(Object.hasOwn(body, 'phoneNumber'), false);
  assert.equal(JSON.stringify(body).includes(token), false);
});

test('persisted session record contains digest but never plaintext import token', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'maker-pair-test-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const token = 'persisted-secret-token';
  const record = {
    sessionId: newSessionId(), phoneNumber: '15551234567', method: 'code',
    status: 'pairing', connected: false, createdAt: new Date().toISOString(),
    authPath: directory, importToken: token, importTokenDigest: tokenDigest(token),
    importMessageSent: false, reconnectAttempts: 0,
  };
  await persist(record);
  const serialized = await fs.readFile(path.join(directory, 'record.json'), 'utf8');
  const saved = JSON.parse(serialized);
  assert.equal(serialized.includes(token), false);
  assert.equal(Object.hasOwn(saved, 'importToken'), false);
  assert.equal(saved.importTokenDigest, tokenDigest(token));
  assert.equal(matchesToken(token, saved.importTokenDigest), true);
});
