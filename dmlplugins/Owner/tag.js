const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      await ownerMiddleware(context, async () => {
          const { client, m, args, participants, text } = context;
          const fq = getFakeQuoted(m);
  if (!m.isGroup) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • Command meant for groups.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
  client.sendMessage(m.chat, { text : text ? text : 'Attention Here' , mentions: participants.map(a => a.id)}, { quoted: fq });
  });
  }
  