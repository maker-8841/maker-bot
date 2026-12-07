const axios = require('axios');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'capcut',
      alias: ['cc', 'capcutdl'],
      description: 'Download CapCut videos',
      run: async (context) => {
          const { client, m, text, prefix } = context;
          const fq = getFakeQuoted(m);
          if (!text) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  CAPCUT DL \n║  • \n║  • Usage: ${prefix}capcut <url>\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          if (!text.match(/capcut\.com/i)) return m.reply('That doesn\'t look like a CapCut link.');
          try {
              await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
              const { data } = await axios.get(`https://api.siputzx.my.id/api/d/capcut?url=${encodeURIComponent(text)}`, { timeout: 15000 });
              if (!data?.data?.play) throw new Error('no data');
              const result = data.data;
              await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
              await client.sendMessage(m.chat, {
                  video: { url: result.play },
                  caption: `╔═✦「 Maker-Bot 」✦═╗\n   ║  CAPCUT VIDEO \n║  • Title: ${result.title || 'Unknown'}\n║  • Author: ${result.author || 'Unknown'}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
              }, { quoted: fq });
          } catch {
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
              m.reply('╔═✦「 Maker-Bot 」✦═╗\n║  • Failed to download. Check the link and try again.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
          }
      }
  };
  