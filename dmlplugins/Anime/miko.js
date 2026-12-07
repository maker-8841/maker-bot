const { getAnime } = require('../../lib/dmlApi');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'miko',
      aliases: ['mikoanimegirl', 'animeshrinkgirl'],
      description: 'Get a random miko/shrine maiden anime image',
      run: async (context) => {
          const { client, m } = context;
          const fq = getFakeQuoted(m);
          try {
              await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
              const url = await getAnime('miko');
              await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
              await client.sendMessage(m.chat, {
                  image: { url },
                  caption: '╔═✦「 Maker-Bot 」✦═╗\n   ║  Mɪᴋᴏ \n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot'
              }, { quoted: fq });
          } catch (error) {
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
              await m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • Miko unavailable!\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
          }
      }
  };
  