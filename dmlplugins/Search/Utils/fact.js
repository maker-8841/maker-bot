const axios = require('axios');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      const { client, m } = context;
      const fq = getFakeQuoted(m);
      try {
          await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
          const { data } = await axios.get('https://uselessfacts.jsph.pl/api/v2/facts/random?language=en', { timeout: 8000 });
          const fact = data?.text;
          if (!fact) throw new Error('no fact');
          await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
          await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  RANDOM FACT \n║  • \n║  • ${fact}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      } catch {
          await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
          m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Couldn't fetch a fact. The universe said no.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      }
  };
  