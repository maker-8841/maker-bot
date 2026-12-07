const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      await ownerMiddleware(context, async () => {
          const { client, m } = context;
          const fq = getFakeQuoted(m);
          await client.sendMessage(m.chat, { react: { text: '🔄', key: m.key } });
          await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  RESTART \n║  • \n║  • Restarting Maker-Bot...\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          setTimeout(() => { process.exit(0); }, 3000);
      });
  };
  