const { getFakeQuoted } = require('../../lib/fakeQuoted');
  const polls = new Map();
  module.exports = {
      name: 'poll',
      alias: ['createpoll', 'vote'],
      description: 'Create a group poll',
      run: async (context) => {
          const { client, m } = context;
          const fq = getFakeQuoted(m);
          if (!m.isGroup) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Group only command, dumbass.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          const input = (context.text || context.q || '').trim();
          if (!input.includes('|')) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Format: .poll Question | Option1 | Option2 | ...\n║  • Example: .poll Best bot? | Maker-Bot | Other bots\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          const parts = input.split('|').map(s => s.trim()).filter(Boolean);
          if (parts.length < 3) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Need at least a question + 2 options.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          const question = parts[0];
          const options = parts.slice(1).slice(0, 12);
          try {
              await client.sendMessage(m.chat, {
                  poll: {
                      name: question,
                      values: options,
                      selectableCount: 1
                  }
              });
          } catch {
              const nums = ['1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣','🔟','⓫','⓬'];
              const optText = options.map((o,i) => `├ ${nums[i]||'•'} ${o}`).join('\n   ');
              await client.sendMessage(m.chat, {
                  text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  POLL \n║  • ❓ ${question}\n   ${optText}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
              }, { quoted: fq });
          }
      }
  };
  