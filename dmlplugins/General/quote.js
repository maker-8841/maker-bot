const axios = require('axios');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'quote',
      aliases: ['inspire', 'motivation', 'qotd'],
      description: 'Get a random motivational quote',
      run: async (context) => {
          const { client, m } = context;
          const fq = getFakeQuoted(m);
          try {
              const res = await axios.get('https://zenquotes.io/api/random', { timeout: 8000 });
              const q = res.data?.[0];
              if (!q) throw new Error('empty');
              return client.sendMessage(m.chat, {
                  text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  Qᴜᴏᴛᴇ \n║  • \n║  • ❝ ${q.q} ❞\n║  • \n║  • — ${q.a}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
              }, { quoted: fq });
          } catch {
              return client.sendMessage(m.chat, { text: '╔═✦「 Maker-Bot 」✦═╗\n   ║  Qᴜᴏᴛᴇ \n║  • \n║  • No quotes today. Universe is offline.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot' }, { quoted: fq });
          }
      }
  };
  