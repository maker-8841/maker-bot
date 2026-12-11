
import { sendInteractive } from '../../lib/sendInteractive.js';
import { resolveYoutubeAudio, mediaBuffer } from '../../lib/downloaderChain.js';
import yts from 'yt-search';

export default async (context) => {
  const { client, m, text } = context;

  const react = async (emoji) => {
    await client.sendMessage(m.chat, {
      react: { text: emoji, key: m.reactKey || m.key }
    }).catch(() => {});
  };

  const formatStylishReply = (message) => {
    return `╭─❏ 「 SONG 」\n│ ${message}\n╰───────────────\n> © Powered By MAKER-BOT`;
  };

  if (!text?.trim()) {
    await react('❌');
    return sendInteractive(
      client,
      m,
      formatStylishReply('Give me a song name. Example: .song Diamond Platnumz')
    );
  }

  if (text.length > 100) {
    await react('❌');
    return sendInteractive(
      client,
      m,
      formatStylishReply('Keep the song name short, max 100 chars.')
    );
  }

  try {
    await react('🔎');

    // Search YouTube
    const search = await yts(text.trim());
    const song = search?.videos?.[0];

    if (!song?.url) {
      await react('❌');
      return sendInteractive(
        client,
        m,
        formatStylishReply('No songs found. Try another song.')
      );
    }

    const title = song.title || 'Unknown Song';
    const artist = song.author?.name || 'Unknown Artist';
    const duration = song.duration?.timestamp || 'Unknown';
    const views = song.views?.toLocaleString() || 'Unknown';
    const uploaded = song.ago || 'Unknown';

    // Download audio using downloader chain
    await react('⬇️');

    const media = await resolveYoutubeAudio(song.url);
    const audioBuffer = await mediaBuffer(media);

    if (!audioBuffer || !audioBuffer.length) {
      throw new Error('Downloaded audio is empty.');
    }

    // Song information
    const response =
      `╭─❏ 「 SONG 」\n` +
      `│ 🎵 *${title}*\n` +
      `│ 🎤 *Artist:* ${artist}\n` +
      `│ 👀 *Views:* ${views}\n` +
      `│ ⏱ *Duration:* ${duration}\n` +
      `│ 📅 *Uploaded:* ${uploaded}\n` +
      `│ 🔗 *YouTube:* ${song.url}\n` +
      `│ 📥 *Status:* Download completed\n` +
      `╰───────────────\n` +
      `> © Powered By MAKER-BOT`;

    await sendInteractive(client, m, response);

    // Send MP3 audio directly to WhatsApp
    const safeTitle = title
      .replace(/[\\/:*?"<>|]/g, '')
      .slice(0, 100);

    await client.sendMessage(
      m.chat,
      {
        audio: audioBuffer,
        mimetype: 'audio/mpeg',
        fileName: `${safeTitle}.mp3`,
        ptt: false
      },
      { quoted: m }
    );

    await react('✅');

  } catch (error) {
    console.log('❌ [SONG DOWNLOAD]:', error?.message || error);

    await react('❌');

    await sendInteractive(
      client,
      m,
      formatStylishReply(
        `Song download failed: ${error?.message || 'Unknown error'}. Please try again later.`
      )
    ).catch(() => {});
  }
};
