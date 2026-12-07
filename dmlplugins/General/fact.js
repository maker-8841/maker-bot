const axios = require('axios');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'fact',
      aliases: ['funfact', 'randomfact', 'trivia'],
      description: 'Get a random interesting fact',
      run: async (context) => {
          const { client, m } = context;
          const fq = getFakeQuoted(m);
          try {
              await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
              const res = await axios.get('https://uselessfacts.jsph.pl/api/v2/facts/random?language=en', { timeout: 8000 });
              const factText = res.data?.text || 'No fact available.';
              await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
              return client.sendMessage(m.chat, {
                  text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  Rᴀɴᴅᴏᴍ Fᴀᴄᴛ \n║  • \n║  • 🧠 ${factText}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
              }, { quoted: fq });
          } catch {
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
              return client.sendMessage(m.chat, { text: '╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • Facts took a vacation. Try again.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot' }, { quoted: fq });
          }
      }
  };
  