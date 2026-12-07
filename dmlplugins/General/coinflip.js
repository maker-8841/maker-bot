const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'coinflip',
      aliases: ['flip', 'coin', 'headstails'],
      description: 'Flip a coin',
      run: async (context) => {
          const { client, m } = context;
          const fq = getFakeQuoted(m);
          const result = Math.random() < 0.5 ? '🪙 Heads' : '🪙 Tails';
          return client.sendMessage(m.chat, {
              text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  Cᴏɪɴ Fʟɪᴘ \n║  • \n║  • ${result}\n║  • \n║  • There. Decision made.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
          }, { quoted: fq });
      }
  };
  