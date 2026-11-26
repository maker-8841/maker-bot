import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { loadPlugins, dispatchCommand } from '../src/core/plugins.js';

 test('loads nested plugins and dispatches aliases', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'maker-plugins-'));
  try {
    await mkdir(path.join(dir, 'general'));
    await writeFile(path.join(dir, 'general', 'hello.js'), `export default {commands:[{name:'hello',aliases:['hi'],execute:async ({args})=>'hello '+args.join(' ')}]}`);
    const { registry, errors } = await loadPlugins(dir);
    assert.equal(errors.length, 0);
    assert.equal(await dispatchCommand({ text: '!hi there', prefix: '!', registry }), 'hello there');
    assert.equal(await dispatchCommand({ text: 'plain text', prefix: '!', registry }), null);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('isolates malformed plugins', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'maker-plugins-'));
  try {
    await writeFile(path.join(dir, 'bad.js'), 'throw new Error("bad")');
    await writeFile(path.join(dir, 'good.js'), `export default {commands:[{name:'ok',execute:async ()=>'ok'}]}`);
    const { registry, errors } = await loadPlugins(dir);
    assert.ok(registry.has('ok'));
    assert.equal(errors.length, 1);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('owner-only commands enforce permission', async () => {
  const registry = new Map([['secret', { name: 'secret', permission: 'owner', execute: async () => 'ok' }]]);
  assert.match(await dispatchCommand({ text: '!secret', registry, context: { isOwner: false } }), /restricted/);
});
