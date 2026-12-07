const fetch = require('node-fetch');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'npm',
      aliases: ['npmsearch', 'npmjs'],
      description: 'Search for NPM packages',
      run: async (context) => {
          const { client, m, text } = context;
          const fq = getFakeQuoted(m);
          try {
              const query = (text || '').trim();
              if (!query) return m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Give me a package name, you useless human.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
              await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
              const response = await fetch(`https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(query)}&size=5`, {
                  headers: { 'User-Agent': 'Mozilla/5.0' }
              });
              const data = await response.json();
              const objects = data?.objects || [];
              if (objects.length === 0) {
                  await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
                  return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • No packages found for "${query}".\n║  • Your search skills are as bad as your life choices.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
              }
              let resultText = "╔═✦「 Maker-Bot 」✦═╗\n   ║  NPM SEARCH \n║  • \n   ";
              objects.forEach((obj, index) => {
                  const pkg = obj.package;
                  resultText += `├ ${index + 1}. ${pkg.name} v${pkg.version}\n   `;
                  if (pkg.description) resultText += `├   ${pkg.description.slice(0, 60)}\n   `;
                  resultText += `├   npmjs.com/package/${pkg.name}\n║  • \n   `;
              });
              if (data.total > 5) {
                  resultText += `├ ...and ${data.total - 5} more results\n   `;
              }
              resultText += "╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot";
              await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
              await m.reply(resultText);
          } catch (error) {
              console.error('NPM search error:', error);
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
              await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  NPM ERROR \n║  • \n║  • NPM search failed. ${error.message}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
      }
  };
  