const afkFeature = require('../../Functions/afk');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'afk',
      alias: ['away', 'brb'],
      description: 'Set yourself as AFK',
      run: async (context) => {
          const { client, m } = context;
          const fq = getFakeQuoted(m);
          const senderNum = m.sender.split('@')[0].split(':')[0];
          const reason = context.text || context.q || 'no reason';
          if (afkFeature.isAfk(senderNum)) {
              afkFeature.removeAfk(senderNum);
              return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • AFK removed. Welcome back, ghost. 👁️\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
          afkFeature.setAfk(senderNum, reason);
          return client.sendMessage(m.chat, {
              text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  AFK SET \n║  • @${senderNum} went AFK.\n║  • Reason: ${reason}\n║  • Don't bother them. 🚫\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`,
              mentions: [m.sender]
          });
      }
  };
  