const middleware = require('../../utils/botUtil/middleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      await middleware(context, async () => {
          const { client, m } = context;
          const fq = getFakeQuoted(m);
  const response = await client.groupRequestParticipantsList(m.chat);
  if (response.length === 0) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • There are no pending join requests.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
  let jids = '';
  response.forEach((participant, index) => {
      jids +='+' + participant.jid.split('@')[0];
      if (index < response.length - 1) {
          jids += '\n║  • ';
      }
  });
   client.sendMessage(m.chat, {text:`╔═✦「 Maker-Bot 」✦═╗\n   ║  PENDING REQUESTS \n║  • \n║  • ${jids}\n║  • \n║  • Use .approve-all or .reject-all\n║  • to handle these join requests.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`}, { quoted: fq });
  })
  }
  