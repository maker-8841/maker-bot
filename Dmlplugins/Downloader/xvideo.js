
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
      text: `❌ Imeshindikana kuchagua video:\n\n${error.message}`
    });
    return true;
  });

  if (handled) return;

  if (!query) {
    return client.sendMessage(m.chat, {
      text:
        `╭─❏ 「 XVideos Search 」\n` +
        `│\n` +
        `│ Tafuta video kwa kuandika:\n` +
        `│ ${prefix}xvideo jina la utafutaji\n` +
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
        `│ 🔍 Utafutaji: ${query}\n` +
        `│ 📹 Matokeo: ${results.length}\n` +
        `╰───────────────\n\n` +
        `${list}\n\n` +
        `Jibu kwa kutuma namba ya video unayotaka.\n` +
        `Mfano: 1\n\n` +
        `⏳ Muda wa kuchagua ni dakika 5.\n` +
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
