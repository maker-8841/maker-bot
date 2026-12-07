const { getAnime } = require('../../lib/dmlApi');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'oppai',
      aliases: ['animedance', 'animefan'],
      description: 'Get a random oppai anime image',
      run: async (context) => {
          const { client, m } = context;
          const fq = getFakeQuoted(m);
          try {
              await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
              const url = await getAnime('oppai');
              await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
              await client.sendMessage(m.chat, {
                  image: { url },
                  caption: '╔═✦「 Maker-Bot 」✦═╗\n   ║  Aɴɪᴍᴇ \n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot'
              }, { quoted: fq });
          } catch (error) {
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
              await m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • Try again later!\n   ╚═✦══════════════✦═╝\n   > ©𝐏𝐨𝐰𝐞𝐫𝐞ᴅ 𝐁𝐲 𝐱𝐡_𝐜𝐥𝐢𝐧𝐭𝐨𝐧');
          }
      }
  };
  