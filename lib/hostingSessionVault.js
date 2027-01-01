import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
import { Pool } from 'pg';
const MAX_SESSION_BUNDLE_BYTES = 64 * 1024 * 1024;
let poolPromise = null;
function encryptionKey() {
  const value = String(process.env.SESSION_BACKUP_KEY || '').trim();
  if (!value) throw new Error('SESSION_BACKUP_KEY haijawekwa.');
  if (/^[0-9a-fA-F]{64}$/.test(value)) return Buffer.from(value, 'hex');
  return scryptSync(value, 'maker-hosting-session-vault-v1', 32);
}
async function getPool() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL haijawekwa.');
  if (!poolPromise) {
    poolPromise = (async () => {
      const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: true }, max: 2, connectionTimeoutMillis: 10000, idleTimeoutMillis: 30000 });
      pool.on('error', error => console.error('[HOSTING VAULT] PostgreSQL pool error:', error?.message || error));
      return pool;
    })().catch(error => { poolPromise = null; throw error; });
  }
  return poolPromise;
}
function encrypt(data, key) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(data), cipher.final()]);
  return Buffer.concat([Buffer.from([1]), iv, cipher.getAuthTag(), ciphertext]);
}
function decrypt(payload, key) {
  const bytes = Buffer.from(payload || []);
  if (bytes.length < 30 || bytes[0] !== 1) throw new Error('Session vault format si sahihi.');
  const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(1, 13));
  decipher.setAuthTag(bytes.subarray(13, 29));
  return Buffer.concat([decipher.update(bytes.subarray(29)), decipher.final()]);
}
export async function saveHostingSessionBundle(bundleBase64) {
  const encoded = String(bundleBase64 || '').trim();
  if (!encoded || encoded.length > 90 * 1024 * 1024 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new Error('Session bundle haiko katika muundo unaokubalika.');
  const bundle = Buffer.from(encoded, 'base64');
  if (!bundle.length || bundle.length > MAX_SESSION_BUNDLE_BYTES || bundle[0] !== 0x1f || bundle[1] !== 0x8b) throw new Error('Session bundle si gzip halali au imezidi ukubwa unaoruhusiwa.');
  const id = randomBytes(12).toString('hex');
  const payload = encrypt(bundle, encryptionKey());
  const pool = await getPool();
  await pool.query('INSERT INTO maker_private.hosting_sessions (id, payload) VALUES ($1, $2)', [id, payload]);
  return id;
}
export async function loadHostingSessionBundle(id) {
  const safeId = String(id || '').trim().toLowerCase();
  if (!/^[0-9a-f]{24}$/.test(safeId)) throw new Error('MAKER-HOSTING Session ID si sahihi.');
  const pool = await getPool();
  const result = await pool.query('SELECT payload FROM maker_private.hosting_sessions WHERE id = $1 LIMIT 1', [safeId]);
  if (!result.rows.length) throw new Error('Session ID haipo kwenye MAKER HOSTING vault.');
  const bundle = decrypt(result.rows[0].payload, encryptionKey());
  if (!bundle.length || bundle.length > MAX_SESSION_BUNDLE_BYTES || bundle[0] !== 0x1f || bundle[1] !== 0x8b) throw new Error('Session iliyohifadhiwa imeharibika au si bundle inayotambulika.');
  return bundle.toString('base64');
}
