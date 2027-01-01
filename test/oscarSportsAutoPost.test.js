import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDigest, normalizeEvent } from '../lib/oscarSportsAutoPost.js';

test('Oscar fixture parser reads SportScore API time field', () => {
  const event = normalizeEvent({
    id: 'fixture-123',
    home: 'Arsenal',
    away: 'Chelsea',
    time: '2027-01-02T15:00:00+00:00',
    competition: 'English Premier League',
    status: 'upcoming'
  }, 'football');

  assert.ok(event, 'fixture should be accepted');
  assert.equal(event.participants, 'Arsenal vs Chelsea');
  assert.equal(event.competition, 'English Premier League');
  assert.equal(event.start.toISOString(), '2027-01-02T15:00:00.000Z');
});

test('OSCAR digest combines fixtures from different sports into one grouped post', () => {
  const football = normalizeEvent({
    id: 'football-1', home: 'Arsenal', away: 'Chelsea',
    time: '2027-01-02T15:00:00+00:00', competition: 'Premier League'
  }, 'football');
  const basketball = normalizeEvent({
    id: 'basketball-1', home: 'Lakers', away: 'Celtics',
    time: '2027-01-02T18:00:00+00:00', competition: 'NBA'
  }, 'basketball');
  const cricket = normalizeEvent({
    id: 'cricket-1', home: 'Tanzania', away: 'Kenya',
    time: '2027-01-03T10:00:00+00:00', competition: 'T20'
  }, 'cricket');

  const digest = formatDigest([football, basketball, cricket]);

  assert.match(digest, /OSCAR — RATIBA YA MECHI NA MICHEZO/);
  assert.match(digest, /Arsenal vs Chelsea/);
  assert.match(digest, /Lakers vs Celtics/);
  assert.match(digest, /Tanzania vs Kenya/);
  assert.match(digest, /FOOTBALL/);
  assert.match(digest, /BASKETBALL/);
  assert.match(digest, /CRICKET/);
  assert.equal((digest.match(/OSCAR — RATIBA YA MECHI NA MICHEZO/g) || []).length, 1);
});
