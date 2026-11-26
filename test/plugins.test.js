import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { loadPlugins, dispatchCommand } from '../src/core/plugins.js';

test('loads nested plugins and aliases atomically', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'maker-plugins-'));
  try {
    await writeFile(path.join(dir, 'first.js'), `export default {commands:[{name:'hello',aliases:['hi'],execute:async ({args})=>'hello '+args.join(' ')}]}`);
    await writeFile(path.join(dir, 'bad.js'), 'throw new Error("bad")');
    const { registry, errors } = await loadPlugins(dir);
    assert.equal(errors.length, 1);
    assert.equal(await dispatchCommand({ text: '!hi there', prefix: '!', registry }), 'hello there');
    assert.equal(await dispatchCommand({ text: 'plain text', prefix: '!', registry }), null);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('rejects duplicate commands without partially registering plugin', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'maker-plugins-'));
  try {
    await writeFile(path.join(dir, 'duplicate.js'), `export default {commands:[{name:'newcmd',execute:async ()=>'ok'},{name:'newcmd',execute:async ()=>'bad'}]}`);
    const { registry, errors } = await loadPlugins(dir);
    assert.equal(errors.length, 1);
    assert.equal(registry.has('newcmd'), false);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
