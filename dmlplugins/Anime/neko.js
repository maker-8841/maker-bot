const { getAnime } = require('../../lib/dmlApi');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'neko',
      aliases: ['catgirl', 'nekopic'],
      description: 'Get a random neko image',
      run: async (context) => {
          const { client, m } = context;
          const fq = getFakeQuoted(m);
          try {
              await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
              const url = await getAnime('neko');
              await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
              await client.sendMessage(m.chat, {
                  image: { url },
                  caption: '╔═✦「 Maker-Bot 」✦═╗\n   ║  Nᴇᴋᴏ \n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot'
              }, { quoted: fq });
          } catch (error) {
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
              await m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • Neko ran away!\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
          }
      }
  };
  