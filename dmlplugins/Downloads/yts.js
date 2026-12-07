const yts = require("yt-search");
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
    const { client, m, text } = context;
    const fq = getFakeQuoted(m);
    const formatStylishReply = (message) => {
      return `╔═✦「 Maker-Bot 」✦═╗\n║  • ${message}\n   ╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot\n   Pσɯҽɾԃ Ⴆყ Maker-Bot`;
    };
    if (!text) {
      return client.sendMessage(
        m.chat,
        { text: formatStylishReply("Yo, drop a search term, fam! 🔍 Ex: .yts Alan Walker Alone") },
        { quoted: fq, ad: true }
      );
    }
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
    try {
      const searchResult = await yts(text);
      if (!searchResult || !searchResult.videos || searchResult.videos.length === 0) {
        return client.sendMessage(
          m.chat,
          { text: formatStylishReply("Bruh, no YouTube results found! 😕 Try another search.") },
          { quoted: fq, ad: true }
        );
      }
      // Take first 5 results
      const videos = searchResult.videos.slice(0, 5);
      let replyText = `🔎 *YouTube Search Results for:* ${text}\n   \n   `;
      for (let i = 0; i < videos.length; i++) {
        const v = videos[i];
        replyText += `╔═✦「 Maker-Bot 」✦═╗\n   `;
        replyText += `🎬 *Title:* ${v.title}\n   `;
        replyText += `📎 *Link:* ${v.url}\n   `;
        replyText += `👤 *Author:* ${v.author.name} (${v.author.url})\n   `;
        replyText += `👁 *Views:* ${v.views.toLocaleString()}\n   `;
        replyText += `⏳ *Duration:* ${v.timestamp}\n   `;
        replyText += `📅 *Uploaded:* ${v.ago}\n   `;
        replyText += `\n   `;
      }
      replyText += `╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot\n   Pσɯҽɾԃ Ⴆყ Maker-Bot`;
      await client.sendMessage(
        m.chat,
        { text: replyText },
        { quoted: fq, ad: true }
      );
      // Optionally send thumbnail of the first result
      await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
      await client.sendMessage(
        m.chat,
        {
          image: { url: videos[0].thumbnail },
          caption: formatStylishReply(`🎬 First result: *${videos[0].title}*\n   📎 ${videos[0].url}`),
        },
        { quoted: fq }
      );
    } catch (error) {
      await client.sendMessage(
        m.chat,
        { text: formatStylishReply(`Error: ${error.message}`) },
        { quoted: fq, ad: true }
      );
    }
  };