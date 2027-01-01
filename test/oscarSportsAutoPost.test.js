import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeEvent } from '../lib/oscarSportsAutoPost.js';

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
