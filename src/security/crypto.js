import crypto from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';

function getKey() {
  const raw = process.env.SESSION_ENCRYPTION_KEY;
  if (!raw) throw new Error('SESSION_ENCRYPTION_KEY must be configured');
  const key = Buffer.from(raw, 'base64');
  if (key.length !== 32) throw new Error('SESSION_ENCRYPTION_KEY must be a base64-encoded 32-byte key');
  return key;
}

export function encryptSessionValue(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(String(value), 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map(part => part.toString('base64')).join('.');
}

export function decryptSessionValue(envelope) {
  const parts = String(envelope).split('.');
  if (parts.length !== 3) throw new Error('Invalid encrypted session value');
  const [iv, tag, ciphertext] = parts.map(part => Buffer.from(part, 'base64'));
  const decipher = crypto.createDecipheriv(ALGORITHM, getKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

export function hashApiKey(apiKey) {
  return crypto.createHash('sha256').update(apiKey).digest('hex');
}

export function createApiKey() {
  return `mb_${crypto.randomBytes(32).toString('base64url')}`;
}
