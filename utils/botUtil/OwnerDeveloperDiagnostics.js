// Strict gate for private system diagnostics.
// Use the identity flags already resolved by src/dml.js (including WhatsApp LID mapping).
const DEVELOPER_NUMBER = '255757518841';

function normalizeNumber(value) {
  return String(value || '').split('@')[0].split(':')[0].replace(/\D/g, '').slice(-12);
}

export function isOwnerOrDeveloper(context = {}) {
  const sender = normalizeNumber(context.m?.sender);
  const envOwner = normalizeNumber(process.env.OWNER_NUMBER);
  const envDeveloper = normalizeNumber(process.env.DEVELOPER_NUMBER || DEVELOPER_NUMBER);

  // isEnvOwner/isDev are resolved centrally by the bot and handle its sender identity.
  // Do not use context.Owner here because it also includes SUDO users.
  return context.isEnvOwner === true
    || context.isDev === true
    || (!!envOwner && !!sender && sender === envOwner)
    || (!!envDeveloper && !!sender && sender === envDeveloper);
}

export async function requireOwnerOrDeveloper(context = {}) {
  if (isOwnerOrDeveloper(context)) return true;
  // No reply to ordinary users; never expose internal diagnostics.
  return false;
}
