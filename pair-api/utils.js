'use strict';

const crypto = require('node:crypto');

function normalizePhoneNumber(input) {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!/^\+?[0-9\s().-]+$/.test(trimmed)) return null;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 6 && digits.length <= 15 ? digits : null;
}

function newSessionId() {
  return crypto.randomUUID();
}

function newImportToken() {
  return crypto.randomBytes(32).toString('base64url');
}

function tokenDigest(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function matchesToken(token, expectedDigest) {
  if (typeof token !== 'string' || typeof expectedDigest !== 'string') return false;
  const actual = Buffer.from(tokenDigest(token), 'hex');
  const expected = Buffer.from(expectedDigest, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function isSessionId(value) {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

module.exports = { normalizePhoneNumber, newSessionId, newImportToken, tokenDigest, matchesToken, isSessionId };
