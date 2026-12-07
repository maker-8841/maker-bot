'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizePhoneNumber, newSessionId, newImportToken, tokenDigest, matchesToken, isSessionId } = require('./utils');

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
