import crypto from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';

function getKey() {
  const key = Buffer.from(process.env.SESSION_ENCRYPTION_KEY || '', 'base64');
  if (key.length !== 32) throw new Error('SESSION_ENCRYPTION_KEY must be a base64-encoded 32-byte key');
  return key;
}

export function encryptSessionValue(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(String(value), 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map(value => value.toString('base64')).join('.');
}

export function decryptSessionValue(envelope) {
  const [iv, tag, ciphertext] = String(envelope).split('.').map(value => Buffer.from(value, 'base64'));
  if (!iv || !tag || !ciphertext) throw new Error('Invalid encrypted session value');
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
