const { getAnime } = require('../../lib/dmlApi');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'maid',
      aliases: ['animemaid', 'maidpic'],
      description: 'Get a random anime maid image',
      run: async (context) => {
          const { client, m } = context;
          const fq = getFakeQuoted(m);
          try {
              await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
              const url = await getAnime('maid');
              await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
              await client.sendMessage(m.chat, {
                  image: { url },
                  caption: '╔═✦「 Maker-Bot 」✦═╗\n   ║  Mᴀɪᴅ \n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot'
              }, { quoted: fq });
          } catch (error) {
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
              await m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • Maid is busy!\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
          }
      }
  };
  