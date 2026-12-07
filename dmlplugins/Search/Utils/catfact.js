const axios = require('axios');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      const { client, m } = context;
      const fq = getFakeQuoted(m);
      try {
          await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
          const { data } = await axios.get('https://catfact.ninja/fact', { timeout: 8000 });
          const fact = data?.fact;
          if (!fact) throw new Error('no fact');
          await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
          await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  CAT FACT \n║  • \n║  • ${fact}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      } catch {
          await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
          m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • API down. Even the cats went offline.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      }
  };
  