const { getAnime } = require('../../lib/dmlApi');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'blush',
      aliases: ['animeblush', 'embarrass'],
      description: 'Send a blushing anime image',
      run: async (context) => {
          const { client, m } = context;
          const fq = getFakeQuoted(m);
          try {
              await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
              const url = await getAnime('blush');
              await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
              await client.sendMessage(m.chat, {
                  image: { url },
                  caption: '╔═✦「 Maker-Bot 」✦═╗\n   ║  Bʟᴜsʜ \n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot'
              }, { quoted: fq });
          } catch (error) {
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
              await m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • Too embarrassed to show up!\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
          }
      }
  };
  