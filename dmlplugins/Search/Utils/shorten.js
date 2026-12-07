const axios = require('axios');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'shorten',
      aliases: ['shorturl', 'tinyurl', 'shrinkurl'],
      description: 'Shorten a URL',
      run: async (context) => {
          const { client, m, text } = context;
          const fq = getFakeQuoted(m);
          const url = (text || '').trim();
          if (!url || !url.startsWith('http')) {
              return client.sendMessage(m.chat, {
                  text: '╔═✦「 Maker-Bot 」✦═╗\n   ║  URL Sʜᴏʀᴛᴇɴᴇʀ \n║  • \n║  • Give me a valid URL to shorten.\n║  • Usage: .shorten https://example.com/very/long/url\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot'
              }, { quoted: fq });
          }
          try {
              await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
              const res = await axios.get(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(url)}`, { timeout: 8000 });
              const short = res.data;
              await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
              return client.sendMessage(m.chat, {
                  text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  URL Sʜᴏʀᴛᴇɴᴇʀ \n║  • \n║  • 🔗 Original: ${url.slice(0,60)}${url.length>60?'...':''}\n║  • ✅ Shortened: ${short}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
              }, { quoted: fq });
          } catch {
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
              return client.sendMessage(m.chat, { text: '╔═✦「 Maker-Bot 」✦═╗\n   ║  URL Sʜᴏʀᴛᴇɴᴇʀ \n║  • \n║  • Couldn\'t shorten that. It stays long.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot' }, { quoted: fq });
          }
      }
  };
  