const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { getSudoUsers, addSudoUser } = require('../../Database/config');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
    await ownerMiddleware(context, async () => {
      const { client, m, args } = context;
      const fq = getFakeQuoted(m);
      let numberToAdd;
      if (m.quoted) {
        numberToAdd = m.quoted.sender.split('@')[0];
      } else if (m.mentionedJid && m.mentionedJid.length > 0) {
        numberToAdd = m.mentionedJid[0].split('@')[0];
      } else {
        numberToAdd = args[0];
      }
      if (!numberToAdd || !/^\d+$/.test(numberToAdd)) {
        return await m.reply(
          `╔═✦「 Maker-Bot 」✦═╗\n   ` +
          `║  ADD SUDO \n   ` +
          `├\n   ` +
          `├ Pathetic attempt, moron!\n   ` +
          `├ Give me a valid number or quote a user, fool!\n   ` +
          `╚═✦══════════════✦═╝\n   ` +
          `> ©Powered by Maker-Bot`
        );
      }
      const sudoUsers = await getSudoUsers();
      if (sudoUsers.includes(numberToAdd)) {
        return await m.reply(
          `╔═✦「 Maker-Bot 」✦═╗\n   ` +
          `║  ADD SUDO \n   ` +
          `├\n   ` +
          `├ Already a sudo user, you clueless twit!\n   ` +
          `├ ${numberToAdd} is already in the elite ranks.\n   ` +
          `╚═✦══════════════✦═╝\n   ` +
          `> ©Powered by Maker-Bot`
        );
      }
      await addSudoUser(numberToAdd);
      await client.sendMessage(m.chat, { react: { text: '⚙️', key: m.key } });
      await m.reply(
        `╔═✦「 Maker-Bot 」✦═╗\n   ` +
        `║  ADD SUDO \n   ` +
        `├\n   ` +
        `├ Bow down!\n   ` +
        `├ ${numberToAdd} is now a Sudo King!\n   ` +
        `╚═✦══════════════✦═╝\n   ` +
        `> ©Powered by Maker-Bot`
      );
    });
  };
  