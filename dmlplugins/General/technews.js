const axios = require('axios');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'technews',
      aliases: ['techupdates', 'latestnews'],
      description: 'Get latest tech news headlines',
      run: async (context) => {
          const { client, m } = context;
          const fq = getFakeQuoted(m);
          try {
              await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
              const res = await axios.get('https://techcrunch.com/wp-json/wp/v2/posts?per_page=5&_fields=title,link,date', { timeout: 10000 });
              const articles = res.data || [];
              if (!articles.length) throw new Error('No articles');
              const headlines = articles.map((a, i) =>
                  `├ [${i+1}] ${(a.title?.rendered||'').replace(/&amp;/g,'&').replace(/&#8217;/g,"'").replace(/&#8216;/g,"'")}\n║  •     🔗 ${a.link||''}`
              ).join('\n║  • \n   ');
              await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
              return client.sendMessage(m.chat, {
                  text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  Tᴇᴄʜ Nᴇᴡs \n║  • \n   ${headlines}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
              }, { quoted: fq });
          } catch {
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
              return client.sendMessage(m.chat, { text: '╔═✦「 Maker-Bot 」✦═╗\n   ║  Tᴇᴄʜ Nᴇᴡs \n║  • \n║  • Tech world went offline. How ironic.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot' }, { quoted: fq });
          }
      }
  };
  