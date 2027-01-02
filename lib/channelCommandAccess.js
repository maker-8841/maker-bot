function digits(value) {
  return String(value || '').split('@')[0].split(':')[0].replace(/\\D/g, '');
}

function configuredNumbers(value) {
  return String(value || '')
    .split(/[;,\\s]+/)
    .map(item => item.replace(/\\D/g, ''))
    .filter(item => item.length >= 7 && item.length <= 15);
}

function senderNumber(context) {
  const m = context?.m || {};
  const candidates = [
    m.sender,
    m.key?.participantAlt,
    m.key?.participant,
    m.key?.remoteJidAlt,
    m.key?.remoteJid
  ].filter(Boolean);

  for (const candidate of candidates) {
    const raw = String(candidate);
    if (raw.endsWith('@lid')) {
      try {
        const resolved = globalThis.resolvePhoneFromLid?.(raw);
        const mapped = digits(resolved);
        if (mapped.length >= 7 && mapped.length <= 15) return mapped;
      } catch {}
      continue;
    }
    const number = digits(raw);
    if (number.length >= 7 && number.length <= 15) return number;
  }
  return '';
}

export async function withChannelCommandAccess(context, channel, next) {
  if (context?.Owner === true) return next();

  const envName = channel === 'LIPA'
    ? 'LIPA_CHANNEL_ADMINS'
    : channel === 'MAKERTECH'
      ? 'MAKERTECH_CHANNEL_ADMINS'
      : null;

  if (!envName || !context?.m?.reply) return;
  const allowed = configuredNumbers(process.env[envName]);
  const sender = senderNumber(context);

  if (!sender || !allowed.includes(sender)) {
    return context.m.reply(
      '❌ Huna ruhusa. Command hii inaruhusiwa kwa Owner wa MAKER-BOT au admin aliyeidhinishwa wa Channel hii pekee.'
    );
  }

  return next();
}
