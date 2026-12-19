import { sendInteractive } from '../../lib/sendInteractive.js';
import { resolveYoutubeAudio, mediaBuffer } from '../../lib/downloaderChain.js';
import { sendAudioSafe } from '../../lib/sendAudioSafe.js';

export default {
  name: 'play',
  aliases: ['ply', 'playy', 'pl'],
  description: 'Downloads songs from YouTube and sends audio',

  run: async (context) => {
    const { client, m, text } = context;

    const log = (step, details = '') => {
      console.log(`[PLAY DEBUG] ${step}`, details);
    };

    await client.sendMessage(m.chat, {
      react: { text: '⌛', key: m.reactKey }
    }).catch(() => {});

    const fmt = (msg) =>
      `╭─❏ 「 PLAY」\n│ ${msg}\n╰───────────────\n> ©𝐏𝐨𝐰𝐞𝐫𝐞𝐝 𝐁𝐲 Maker Tech`;

    try {
      const query = (text || '').trim();

      log('COMMAND RECEIVED', query);

      if (!query) {
        await client.sendMessage(m.chat, {
          react: { text: '❌', key: m.reactKey }
        }).catch(() => {});

        return sendInteractive(
          client,
          m,
          fmt('Give a song name OR a YouTube link.\n│ Example: .play harlem shake\n│ Example: .play https://youtu.be/xxxx')
        );
      }

      log('STARTING YOUTUBE AUDIO RESOLUTION');

      const media = await resolveYoutubeAudio(query);

      log('YOUTUBE AUDIO RESOLVED', {
        title: media?.title,
        channel: media?.channel,
        duration: media?.duration,
        hasUrl: Boolean(media?.url),
        hasLink: Boolean(media?.link)
      });

      log('STARTING MEDIA BUFFER');

      const buf = await mediaBuffer(media);

      log('MEDIA BUFFER READY', {
        isBuffer: Buffer.isBuffer(buf),
        size: buf?.length
      });

      if (!buf || !buf.length) {
        throw new Error('Downloaded audio buffer is empty');
      }

      const title = (media.title || query || 'audio').slice(0, 80);
      const meta = [media.channel, media.duration]
        .filter(Boolean)
        .join(' · ');

      const caption =
        `╭─❏ 「 PLAY」\n│ 🎵 ${title}${meta ? `\n│ ${meta}` : ''}\n╰───────────────\n> ©𝐏𝐨𝐰𝐞𝐫𝐞𝐝 𝐁𝐲 Maker Tech`;

      log('STARTING WHATSAPP AUDIO SEND');

      await sendAudioSafe(client, m.chat, buf, {
        title,
        quoted: m,
        caption
      });

      log('AUDIO SENT SUCCESSFULLY');

      await client.sendMessage(m.chat, {
        react: { text: '✅', key: m.reactKey }
      }).catch(() => {});

    } catch (error) {
      console.error('[PLAY ERROR]', error);
      console.error('[PLAY ERROR STACK]', error?.stack);

      await client.sendMessage(m.chat, {
        react: { text: '❌', key: m.reactKey }
      }).catch(() => {});

      await sendInteractive(
        client,
        m,
        fmt(`Play failed: ${error.message || error}`)
      );
    }
  }
};
