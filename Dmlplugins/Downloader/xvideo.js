
import {
  searchXVideos,
  saveXVideoSelection,
  handlePendingXVideoReply
} from '../../lib/xvideoSearch.js';

export default async (context) => {
  const { client, m, text, prefix } = context;

  const query = String(text || '').trim();

  // HANDLE VIDEO NUMBER SELECTION FIRST
  const handled = await handlePendingXVideoReply(
    client,
    m,
    query
  ).catch(async (error) => {
    await client.sendMessage(m.chat, {
      text: `❌ Failed to select the video:\n\n${error.message}`
    });
    return true;
  });

  if (handled) return;

  if (!query) {
    return client.sendMessage(m.chat, {
      text:
        `╭─❏ 「 XVideos Search 」\n` +
        `│\n` +
        `│ Search for a video using:\n` +
        `│ ${prefix}xvideo search query\n` +
        `│\n` +
        `╰───────────────\n` +
        `> MAKER BOT`
    });
  }

  await client.sendMessage(m.chat, {
    react: {
      text: '🔎',
      key: m.reactKey
    }
  }).catch(() => {});

  try {
    const results = await searchXVideos(query);

    saveXVideoSelection(m, results);

    const list = results.map((item, index) =>
      `${index + 1}. ${item.title}`
    ).join('\n\n');

    await client.sendMessage(m.chat, {
      text:
        `╭─❏ 「 XVideos Results 」\n` +
        `│ 🔍 Search: ${query}\n` +
        `│ 📹 Results: ${results.length}\n` +
        `╰───────────────\n\n` +
        `${list}\n\n` +
        `Reply with the number of the video you want.\n` +
        `Mfano: 1\n\n` +
        `⏳ You have 5 minutes to select a video.\n` +
        `> MAKER BOT`
    });

    await client.sendMessage(m.chat, {
      react: {
        text: '✅',
        key: m.reactKey
      }
    }).catch(() => {});

  } catch (error) {
    await client.sendMessage(m.chat, {
      text: `❌ XVideos Search Failed\n\n${error.message}`
    });
  }
};
