
function detectAudioType(buffer, fallback = 'audio/mpeg') {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) {
    return { mimetype: fallback, ext: fallback === 'audio/mp4' ? 'm4a' : 'mp3' };
  }

  // MP4 / M4A
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 4, 8) === 'ftyp'
  ) {
    return { mimetype: 'audio/mp4', ext: 'm4a' };
  }

  // MP3 with ID3 metadata
  if (buffer.toString('ascii', 0, 3) === 'ID3') {
    return { mimetype: 'audio/mpeg', ext: 'mp3' };
  }

  // MP3 frame sync
  if (
    buffer[0] === 0xff &&
    (buffer[1] & 0xe0) === 0xe0
  ) {
    return { mimetype: 'audio/mpeg', ext: 'mp3' };
  }

  // OGG / OPUS
  if (buffer.toString('ascii', 0, 4) === 'OggS') {
    return { mimetype: 'audio/ogg', ext: 'ogg' };
  }

  // WAV
  if (
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WAVE'
  ) {
    return { mimetype: 'audio/wav', ext: 'wav' };
  }

  // AAC ADTS
  if (
    buffer[0] === 0xff &&
    (buffer[1] & 0xf6) === 0xf0
  ) {
    return { mimetype: 'audio/aac', ext: 'aac' };
  }

  return {
    mimetype: fallback,
    ext: fallback === 'audio/mp4' ? 'm4a' : 'mp3'
  };
}

function safeFileName(name, ext = 'mp3') {
  const base = String(name || 'audio')
    .replace(/[^\w\s\-\.\(\)\[\]]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80) || 'audio';

  const cleanExt = String(ext || 'mp3').replace(/^\./, '');

  const withoutOldExt = base.replace(/\.(mp3|m4a|aac|ogg|wav)$/i, '');

  return `${withoutOldExt || 'audio'}.${cleanExt}`;
}

export async function sendAudioSafe(client, jid, buffer, {
  title = 'audio',
  quoted = null,
  caption = '',
  mimetype = null,
  ptt = false
} = {}) {
  if (!client || !jid) {
    throw new Error('Missing WhatsApp client or chat ID');
  }

  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error('Invalid or empty audio buffer');
  }

  const detected = detectAudioType(
    buffer,
    mimetype || 'audio/mpeg'
  );

  const finalMime = mimetype || detected.mimetype;

  const mimeExtensions = {
    'audio/mpeg': 'mp3',
    'audio/mp3': 'mp3',
    'audio/mp4': 'm4a',
    'audio/aac': 'aac',
    'audio/ogg': 'ogg',
    'audio/opus': 'ogg',
    'audio/wav': 'wav',
    'audio/x-wav': 'wav'
  };

  const ext = mimeExtensions[finalMime] || detected.ext;
  const fileName = safeFileName(title, ext);

  if (caption) {
    await client.sendMessage(
      jid,
      { text: caption },
      quoted ? { quoted } : {}
    );
  }

  await client.sendMessage(
    jid,
    {
      audio: buffer,
      mimetype: finalMime,
      ptt: Boolean(ptt),
      fileName
    },
    quoted ? { quoted } : {}
  );

  return true;
}

export default sendAudioSafe;
