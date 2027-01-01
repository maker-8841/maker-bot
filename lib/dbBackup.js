import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SESSION_DIR = path.resolve(__dirname, '..', 'Session');
const SESSION_DB = path.join(SESSION_DIR, 'auth.db');
const AUTH_FILES = ['auth.db', 'auth.db-wal', 'auth.db-shm', 'auth.db-journal', 'creds.json'];
const MAX_BACKUP_BYTES = 64 * 1024 * 1024;
const BACKUP_INTERVAL_MS = 5 * 60 * 1000;
const FIRST_BACKUP_DELAY_MS = 60 * 1000;

let poolPromise = null;
let backupTimer = null;
let firstBackupTimer = null;
let backupInFlight = false;

function getEncryptionKey() {
  const value = String(process.env.SESSION_BACKUP_KEY || '').trim();
  if (!value) return null;
  if (/^[0-9a-fA-F]{64}$/.test(value)) return Buffer.from(value, 'hex');
  return scryptSync(value, 'maker-bot-session-backup-v1', 32);
}

function encryptSnapshot(data, key) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
  return Buffer.concat([Buffer.from([1]), iv, cipher.getAuthTag(), encrypted]);
}

function decryptSnapshot(payload, key) {
  const data = Buffer.from(payload || []);
  if (data.length < 30 || data[0] !== 1) {
    throw new Error('Unsupported or incomplete session backup format');
  }
  const decipher = createDecipheriv('aes-256-gcm', key, data.subarray(1, 13));
  decipher.setAuthTag(data.subarray(13, 29));
  return Buffer.concat([decipher.update(data.subarray(29)), decipher.final()]);
}

async function getPool() {
  if (!process.env.DATABASE_URL || !getEncryptionKey()) return null;
  if (!poolPromise) {
    poolPromise = (async () => {
      const { Pool } = await import('pg');
      const pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: true },
        max: 1,
        connectionTimeoutMillis: 10000,
        idleTimeoutMillis: 30000
      });
      pool.on('error', error => {
        console.error('[SESSION BACKUP] PostgreSQL pool error:', error?.message || error);
      });
      return pool;
    })().catch(error => {
      poolPromise = null;
      throw error;
    });
  }
  return poolPromise;
}

async function fileExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch (error) {
    if (error?.code === 'ENOENT') return false;
    throw error;
  }
}

async function hasExistingAuthFiles() {
  for (const name of AUTH_FILES) {
    if (await fileExists(path.join(SESSION_DIR, name))) return true;
  }
  return false;
}

async function validateSqliteFile(filePath) {
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(filePath, { readOnly: true });
  try {
    const check = db.prepare('PRAGMA quick_check').get();
    const creds = db.prepare("SELECT 1 AS ok FROM auth_state WHERE k = 'creds'").get();
    return check?.quick_check === 'ok' && Boolean(creds);
  } finally {
    db.close();
  }
}

async function createConsistentSnapshot() {
  const { DatabaseSync, backup } = await import('node:sqlite');
  const source = new DatabaseSync(SESSION_DB, { readOnly: true });
  const tempPath = path.join(
    SESSION_DIR,
    `.auth-backup-${process.pid}-${randomBytes(8).toString('hex')}.sqlite`
  );

  try {
    const creds = source.prepare("SELECT 1 AS ok FROM auth_state WHERE k = 'creds'").get();
    if (!creds) throw new Error('The existing auth database has no credentials row; backup skipped');

    await backup(source, tempPath);
    const stat = await fs.stat(tempPath);
    if (!stat.size || stat.size > MAX_BACKUP_BYTES) {
      throw new Error(`Session snapshot size is invalid (${stat.size} bytes)`);
    }
    if (!(await validateSqliteFile(tempPath))) {
      throw new Error('Session snapshot failed SQLite integrity or credentials validation');
    }
    return await fs.readFile(tempPath);
  } finally {
    source.close();
    await fs.unlink(tempPath).catch(() => {});
  }
}

export async function restoreFromGist() {
  const key = getEncryptionKey();
  if (!process.env.DATABASE_URL || !key) {
    console.warn('[SESSION BACKUP] Restore is not configured. Set DATABASE_URL and SESSION_BACKUP_KEY in Heroku Config Vars.');
    return false;
  }

  // Never replace an existing SQLite database, its sidecars, or a multi-file session.
  if (await hasExistingAuthFiles()) {
    console.log('[SESSION BACKUP] Existing WhatsApp auth files found; restore skipped without modifying them.');
    return false;
  }

  const pool = await getPool();
  if (!pool) return false;
  const result = await pool.query(
    'SELECT payload, updated_at FROM maker_private.maker_bot_session_backups WHERE id = 1'
  );
  if (!result.rows.length) {
    console.warn('[SESSION BACKUP] No previous encrypted backup exists; current Session files were left untouched.');
    return false;
  }

  const plain = decryptSnapshot(result.rows[0].payload, key);
  if (!plain.length || plain.length > MAX_BACKUP_BYTES) {
    throw new Error('Stored Session backup has an invalid size');
  }

  await fs.mkdir(SESSION_DIR, { recursive: true });
  const tempPath = path.join(
    SESSION_DIR,
    `.auth-restore-${process.pid}-${randomBytes(8).toString('hex')}.tmp`
  );
  try {
    await fs.writeFile(tempPath, plain, { mode: 0o600, flag: 'wx' });
    if (!(await validateSqliteFile(tempPath))) {
      throw new Error('Stored Session backup failed SQLite integrity or credentials validation');
    }

    // Recheck immediately before the atomic rename; never overwrite a newly created auth file.
    if (await hasExistingAuthFiles()) {
      console.warn('[SESSION BACKUP] WhatsApp auth files appeared during restore; refusing to overwrite them.');
      return false;
    }
    await fs.rename(tempPath, SESSION_DB);
    console.log(`[SESSION BACKUP] Restored encrypted Session snapshot from ${result.rows[0].updated_at}.`);
    return true;
  } finally {
    await fs.unlink(tempPath).catch(() => {});
  }
}

async function runBackup() {
  if (backupInFlight) return;
  const key = getEncryptionKey();
  if (!process.env.DATABASE_URL || !key) return;
  backupInFlight = true;

  try {
    if (!(await fileExists(SESSION_DB))) {
      console.log('[SESSION BACKUP] SQLite auth.db is not present yet; backup skipped.');
      return;
    }
    const snapshot = await createConsistentSnapshot();
    const encrypted = encryptSnapshot(snapshot, key);
    const pool = await getPool();
    if (!pool) return;

    await pool.query(
      `INSERT INTO maker_private.maker_bot_session_backups (id, payload, updated_at)
       VALUES (1, $1, NOW())
       ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
      [encrypted]
    );
    console.log(`[SESSION BACKUP] Encrypted WhatsApp Session snapshot saved (${snapshot.length} bytes).`);
  } catch (error) {
    console.error('[SESSION BACKUP] Snapshot failed; current Session was not modified:', error?.message || error);
  } finally {
    backupInFlight = false;
  }
}

export function startBackupInterval() {
  if (backupTimer || firstBackupTimer) return;
  if (!process.env.DATABASE_URL || !getEncryptionKey()) {
    console.warn('[SESSION BACKUP] Automatic encrypted backups are disabled until DATABASE_URL and SESSION_BACKUP_KEY are configured.');
    return;
  }
  firstBackupTimer = setTimeout(() => {
    firstBackupTimer = null;
    runBackup().catch(error => console.error('[SESSION BACKUP] Initial backup failed:', error?.message || error));
  }, FIRST_BACKUP_DELAY_MS);
  backupTimer = setInterval(() => {
    runBackup().catch(error => console.error('[SESSION BACKUP] Scheduled backup failed:', error?.message || error));
  }, BACKUP_INTERVAL_MS);
  backupTimer.unref?.();
  firstBackupTimer.unref?.();
}

export function stopBackupInterval() {
  if (firstBackupTimer) clearTimeout(firstBackupTimer);
  if (backupTimer) clearInterval(backupTimer);
  firstBackupTimer = null;
  backupTimer = null;
}
