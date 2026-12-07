const fetch = require("node-fetch");
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  function emojiToTwemojiUrl(emoji) {
      const codepoints = [...emoji]
          .map(c => c.codePointAt(0).toString(16).toLowerCase())
          .filter(cp => cp !== 'fe0f');
      return `https://cdn.jsdelivr.net/gh/jdecked/twemoji@latest/assets/72x72/${codepoints.join('-')}.png`;
  }
  module.exports = async (context) => {
      const { client, m, text } = context;
      const fq = getFakeQuoted(m);
      try {
          if (!text) {
              return m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  EMOJI ART \n║  • \n║  • Give me an emoji!\n║  • Example: .togif 😂\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
          }
          const emojiMatch = text.match(/\p{Emoji}/u);
          if (!emojiMatch) {
              return m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  EMOJI ART \n║  • \n║  • That\'s not an emoji. Give me a real one.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
          }
          await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
          const emoji = emojiMatch[0];
          const imgUrl = emojiToTwemojiUrl(emoji);
          const res = await fetch(imgUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
          if (!res.ok) throw new Error(`Emoji not found in Twemoji set`);
          const buffer = Buffer.from(await res.arrayBuffer());
          await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
          await client.sendMessage(m.chat, {
              image: buffer,
              caption: `╔═✦「 Maker-Bot 」✦═╗\n   ║  EMOJI ART \n║  • \n║  • ${emoji}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
          }, { quoted: fq });
      } catch (error) {
          console.error("togif command error:", error);
          await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
          await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • Failed to fetch emoji art:\n║  • ${error.message}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      }
  };
  