const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { getSudoUsers } = require('../../Database/config');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      const { m } = context;
      const fq = getFakeQuoted(m);
      const sudoUsers = await getSudoUsers();
      if (!sudoUsers || sudoUsers.length === 0) {
        return await m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • No Sudo Users found. You're all alone.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
      }
      await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  SUDO USERS \n║  • \n   ${sudoUsers.map((jid) => `├ ${jid}`).join('\n   ')}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
  };
  