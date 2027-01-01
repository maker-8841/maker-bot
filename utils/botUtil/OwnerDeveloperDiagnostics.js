// Restrict sensitive diagnostics to the configured bot owner and designated developer.
const DEVELOPER_NUMBER = '255757518841';

function normalizeNumber(value) {
  return String(value || '').split('@')[0].split(':')[0].replace(/\\D/g, '').slice(-12);
}

export function isOwnerOrDeveloper(context = {}) {
  const sender = normalizeNumber(context.m?.sender);
  if (!sender) return false;

  const owner = normalizeNumber(process.env.OWNER_NUMBER);
  const developer = normalizeNumber(process.env.DEVELOPER_NUMBER || DEVELOPER_NUMBER);
  const isOwner = !!owner && sender === owner;
  const isDeveloper = sender === developer || context.isDev === true;

  return isOwner || isDeveloper;
}

export async function requireOwnerOrDeveloper(context = {}) {
  if (isOwnerOrDeveloper(context)) return true;
  // Deliberately do not reply to ordinary users or expose diagnostic command details.
  return false;
}
