import crypto from 'node:crypto';
import pg from 'pg';
import { BufferJSON } from '@whiskeysockets/baileys';
import { decryptSessionValue, encryptSessionValue, hashApiKey } from './crypto.js';

export function createStore(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) throw new Error('DATABASE_URL is required');
  const pool = new pg.Pool({ connectionString, ssl: process.env.PGSSLMODE === 'disable' ? false : undefined });
  return {
    pool,
    async migrate() {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS maker_customers (id UUID PRIMARY KEY, name TEXT NOT NULL, api_key_hash TEXT UNIQUE NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
        CREATE TABLE IF NOT EXISTS maker_bots (id UUID PRIMARY KEY, customer_id UUID NOT NULL REFERENCES maker_customers(id) ON DELETE CASCADE, name TEXT NOT NULL, phone_number TEXT, status TEXT NOT NULL DEFAULT 'new', auth_creds TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
        CREATE TABLE IF NOT EXISTS maker_auth_keys (bot_id UUID NOT NULL REFERENCES maker_bots(id) ON DELETE CASCADE, key_id TEXT NOT NULL, encrypted_value TEXT NOT NULL, PRIMARY KEY (bot_id,key_id));
        CREATE TABLE IF NOT EXISTS maker_bot_logs (id BIGSERIAL PRIMARY KEY, bot_id UUID NOT NULL REFERENCES maker_bots(id) ON DELETE CASCADE, level TEXT NOT NULL, message TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
        CREATE TABLE IF NOT EXISTS maker_settings (key TEXT PRIMARY KEY, value JSONB NOT NULL);
        CREATE TABLE IF NOT EXISTS maker_media (kind TEXT PRIMARY KEY, mime_type TEXT NOT NULL, data BYTEA NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
      `);
    },
    async createCustomer(name, apiKey) {
      const id = crypto.randomUUID();
      await pool.query('INSERT INTO maker_customers(id,name,api_key_hash) VALUES($1,$2,$3)', [id, name, hashApiKey(apiKey)]);
      return { id, name };
    },
    async customerForApiKey(apiKey) {
      const { rows } = await pool.query('SELECT id,name FROM maker_customers WHERE api_key_hash=$1', [hashApiKey(apiKey)]);
      return rows[0] ?? null;
    },
    async customerForPhone(phone) {
      const { rows } = await pool.query("SELECT id,name FROM maker_customers WHERE name=$1 LIMIT 1", [phone]);
      return rows[0] ?? null;
    },
    async createBot(customerId, name) {
      const id = crypto.randomUUID();
      await pool.query('INSERT INTO maker_bots(id,customer_id,name) VALUES($1,$2,$3)', [id, customerId, name]);
      return { id, customer_id: customerId, name, status: 'new', phone_number: null };
    },
    async getBot(customerId, botId) {
      const { rows } = await pool.query('SELECT id,customer_id,name,phone_number,status,created_at,updated_at FROM maker_bots WHERE customer_id=$1 AND id=$2', [customerId, botId]);
      return rows[0] ?? null;
    },
    async getBotById(botId) {
      const { rows } = await pool.query('SELECT id,customer_id,name,phone_number,status FROM maker_bots WHERE id=$1', [botId]);
      return rows[0] ?? null;
    },
    async listBots(customerId) {
      const { rows } = await pool.query('SELECT id,customer_id,name,phone_number,status,created_at,updated_at FROM maker_bots WHERE customer_id=$1 ORDER BY created_at DESC', [customerId]);
      return rows;
    },
    async listActiveBots() {
      const { rows } = await pool.query("SELECT id,customer_id,name,phone_number,status FROM maker_bots WHERE status IN ('connected','connecting','pairing')");
      return rows;
    },
    async updateBotInternal(botId, fields) {
      const allowed = ['status','phone_number','auth_creds'];
      const sets = ['updated_at=now()']; const values = [botId];
      for (const [key, value] of Object.entries(fields)) {
        if (!allowed.includes(key) || value === undefined) continue;
        values.push(key === 'auth_creds' && value != null ? encryptSessionValue(value) : value);
        sets.push(`${key}=$${values.length}`);
      }
      await pool.query(`UPDATE maker_bots SET ${sets.join(',')} WHERE id=$1`, values);
    },
    async getAuthCreds(botId) {
      const { rows } = await pool.query('SELECT auth_creds FROM maker_bots WHERE id=$1', [botId]);
      return rows[0]?.auth_creds ? decryptSessionValue(rows[0].auth_creds) : null;
    },
    async getAuthKeys(botId, type, ids) {
      if (!ids.length) return {};
      const keyIds = ids.map(id => `${type}:${id}`);
      const { rows } = await pool.query('SELECT key_id,encrypted_value FROM maker_auth_keys WHERE bot_id=$1 AND key_id=ANY($2::text[])', [botId,keyIds]);
      return Object.fromEntries(rows.map(row => [row.key_id.slice(type.length+1), JSON.parse(decryptSessionValue(row.encrypted_value),BufferJSON.reviver)]));
    },
    async setAuthKeys(botId, data) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        for (const [type,values] of Object.entries(data)) for (const [id,value] of Object.entries(values ?? {})) {
          const keyId = `${type}:${id}`;
          if (value == null) await client.query('DELETE FROM maker_auth_keys WHERE bot_id=$1 AND key_id=$2',[botId,keyId]);
          else await client.query(`INSERT INTO maker_auth_keys(bot_id,key_id,encrypted_value) VALUES($1,$2,$3) ON CONFLICT(bot_id,key_id) DO UPDATE SET encrypted_value=EXCLUDED.encrypted_value`,[botId,keyId,encryptSessionValue(JSON.stringify(value,BufferJSON.replacer))]);
        }
        await client.query('COMMIT');
      } catch(e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
    },
    async log(botId, level, message) { await pool.query('INSERT INTO maker_bot_logs(bot_id,level,message) VALUES($1,$2,$3)',[botId,level,String(message).slice(0,1000)]); },
    async getLogs(customerId, botId, limit=100) {
      const { rows } = await pool.query('SELECT l.level,l.message,l.created_at FROM maker_bot_logs l JOIN maker_bots b ON b.id=l.bot_id WHERE b.customer_id=$1 AND b.id=$2 ORDER BY l.created_at DESC LIMIT $3',[customerId,botId,Math.min(Number(limit)||100,100)]);
      return rows;
    },
    async deleteBot(customerId, botId) {
      const { rowCount } = await pool.query('DELETE FROM maker_bots WHERE customer_id=$1 AND id=$2',[customerId,botId]);
      return rowCount>0;
    },
    async getPublicSettings() {
      const { rows } = await pool.query('SELECT key,value FROM maker_settings');
      const settings=Object.fromEntries(rows.map(r=>[r.key,r.value]));
      return { welcomeMessage:settings.welcomeMessage ?? 'Karibu MAKER BOT', pairingInstructions:settings.pairingInstructions ?? 'Unganisha WhatsApp yako kwa namba ya simu. Tumia pairing code kwenye Linked Devices.' , musicEnabled:false };
    },
    async close(){await pool.end();}
  };
}
