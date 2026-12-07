const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      await ownerMiddleware(context, async () => {
          const { m } = context;
          const fq = getFakeQuoted(m);
          await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  SHUTDOWN \n║  • \n║  • 💀 Maker-Bot going offline...\n║  • Don't cry.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          setTimeout(() => process.exit(0), 2000);
      });
  };
  