import test from 'node:test';
import assert from 'node:assert/strict';

import { app, verifyMetaSignature } from '../src/server.js';

test('health route is available', async () => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const port = server.address().port;

  const response = await fetch(`http://127.0.0.1:${port}/health`);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).name, 'MAKER BOT');

  await new Promise((resolve) => server.close(resolve));
});

test('dashboard is available', async () => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const port = server.address().port;

  const response = await fetch(`http://127.0.0.1:${port}/dashboard`);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /MAKER BOT/);

  await new Promise((resolve) => server.close(resolve));
});

test('Meta signature verification detects an invalid signature', () => {
  assert.equal(verifyMetaSignature(Buffer.from('{}'), 'sha256=invalid', 'secret'), false);
});

test('Meta signature verification accepts a valid signature', () => {
  import('node:crypto').then(({ createHmac }) => {
    const raw = Buffer.from('{}');
    const valid = `sha256=${createHmac('sha256', 'secret').update(raw).digest('hex')}`;
    assert.equal(verifyMetaSignature(raw, valid, 'secret'), true);
  });
});
