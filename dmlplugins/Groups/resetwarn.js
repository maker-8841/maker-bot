const { resetWarn, getWarnCount } = require('../../Database/config');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'resetwarn',
      alias: ['delwarn', 'clearwarn'],
      description: 'Reset warns for a user',
      run: async (context) => {
          const { client, m, isAdmin, isBotAdmin } = context;
          const fq = getFakeQuoted(m);
          if (!m.isGroup) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Group only.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          if (!isAdmin && !isBotAdmin) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Admin only.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          const target = m.quoted?.sender || m.mentionedJid?.[0];
          if (!target) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Reply or mention the user.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          const userNum = target.split('@')[0].split(':')[0];
          await resetWarn(m.chat, userNum);
          return client.sendMessage(m.chat, {
              text: `╔═✦「 Maker-Bot 」✦═╗\n║  • Warns cleared for @${userNum} 🧹\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`,
              mentions: [target]
          });
      }
  };
  