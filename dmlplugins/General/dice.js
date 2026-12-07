const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'dice',
      aliases: ['roll', 'rolldice', 'd6'],
      description: 'Roll one or more dice',
      run: async (context) => {
          const { client, m, text } = context;
          const fq = getFakeQuoted(m);
          const count = Math.min(parseInt(text || '1') || 1, 10);
          const rolls = Array.from({ length: count }, () => Math.floor(Math.random() * 6) + 1);
          const total = rolls.reduce((a, b) => a + b, 0);
          const diceDisplay = rolls.map(r => ['⚀','⚁','⚂','⚃','⚄','⚅'][r-1]).join(' ');
          return client.sendMessage(m.chat, {
              text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  Dɪᴄᴇ Rᴏʟʟ \n║  • \n║  • 🎲 ${diceDisplay}\n║  • 🔢 Rolls: [${rolls.join(', ')}]\n║  • ➕ Total: ${total}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
          }, { quoted: fq });
      }
  };
  