const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

async function atomicWrite(file, contents) {
  const temp = `${file}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(temp, contents, { mode: 0o600, flag: 'wx' });
  await fs.rename(temp, file);
}

async function importFullState() {
  const baseUrl = process.env.PAIR_API_URL;
  const sessionId = process.env.SESSION || '';
  const token = process.env.PAIR_API_TOKEN || '';
  if (!baseUrl || !token || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sessionId)) {
    return false;
  }

  const url = new URL(`/api/session/${sessionId}/auth`, baseUrl);
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`Pair API auth import failed (HTTP ${response.status}).`);
  const bundle = await response.json();
  if (bundle?.version !== 1 || bundle.sessionId !== sessionId || !bundle.files || typeof bundle.files !== 'object' || Array.isArray(bundle.files) || !bundle.files['creds.json']) {
    throw new Error('Pair API returned an invalid multi-file authentication bundle.');
  }

  const sessionDir = path.join(__dirname, '..', 'Dml', 'Session');
  await fs.mkdir(sessionDir, { recursive: true, mode: 0o700 });
  for (const [name, value] of Object.entries(bundle.files)) {
    if (!/^[a-zA-Z0-9._-]+\.json$/.test(name) || name === 'record.json' || !value || typeof value !== 'object') {
      throw new Error('Pair API bundle contains an invalid auth file.');
    }
    await atomicWrite(path.join(sessionDir, name), `${JSON.stringify(value, null, 2)}\n`);
  }
  console.log(`✅ Complete multi-file Baileys state imported for session ${sessionId}`);
  return true;
}

module.exports = importFullState;
