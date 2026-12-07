const axios = require('axios');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'npm',
      aliases: ['npminfo', 'npmpackage', 'npmlookup'],
      description: 'Look up an npm package',
      run: async (context) => {
          const { client, m, text } = context;
          const fq = getFakeQuoted(m);
          const pkg = (text || '').trim();
          if (!pkg) {
              return client.sendMessage(m.chat, {
                  text: '╔═✦「 Maker-Bot 」✦═╗\n   ║  NPM \n║  • \n║  • Usage: .npm express\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot'
              }, { quoted: fq });
          }
          try {
              await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
              const res = await axios.get(`https://registry.npmjs.org/${encodeURIComponent(pkg)}`, { timeout: 8000 });
              const d = res.data;
              const latest = d['dist-tags']?.latest || '?';
              const desc = d.description || 'No description';
              const author = (typeof d.author === 'object' ? d.author?.name : d.author) || 'Unknown';
              const license = d.license || '?';
              const homepage = d.homepage || d.repository?.url || d['repository']?.url || '?';
              const weekly = d.downloads?.weekly || '?';
              const created = d.time?.created ? new Date(d.time.created).toLocaleDateString() : '?';
              await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
              return client.sendMessage(m.chat, {
                  text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  NPM: ${d.name} \n║  • \n║  • 📦 Version: ${latest}\n║  • 📝 Desc: ${desc}\n║  • 👤 Author: ${author}\n║  • 📄 License: ${license}\n║  • 📅 Created: ${created}\n║  • 🔗 ${homepage}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
              }, { quoted: fq });
          } catch {
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
              return client.sendMessage(m.chat, { text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  NPM \n║  • \n║  • Package "${pkg}" not found. Made it up?\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot` }, { quoted: fq });
          }
      }
  };
  