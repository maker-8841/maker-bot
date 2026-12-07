const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      await ownerMiddleware(context, async () => {
          const { client, m, Owner, isBotAdmin } = context;
          const fq = getFakeQuoted(m);
                   if (!m.isGroup) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • This command is meant for groups.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
           if (!isBotAdmin) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • I need admin privileges.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
                   await client.groupParticipantsUpdate(m.chat,  [m.sender], 'promote');
   m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  PROMOTED \n║  • \n║  • Promoted. Now you have power.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
            })
  }
  