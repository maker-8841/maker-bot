import test from 'node:test';
import assert from 'node:assert/strict';

import { app, handleIncomingMessage } from '../src/server.js';

test('health route is available', async () => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const port = server.address().port;

  const response = await fetch(`http://127.0.0.1:${port}/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok' });

  await new Promise((resolve) => server.close(resolve));
});

test('incoming message handler requires a recipient', async () => {
  await assert.doesNotReject(() => handleIncomingMessage('phone-id', {}));
});
