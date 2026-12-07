const middleware = require('../../utils/botUtil/middleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
    await middleware(context, async () => {
      const { client, m, isBotAdmin, isAdmin } = context;
      const fq = getFakeQuoted(m);
      if (!m.isGroup) {
        return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • Yo, genius, this command's\n║  • for groups. Quit embarrassing\n║  • yourself.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      }
      if (!isAdmin) {
        return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • Pfft, you? Admin? Get real,\n║  • loser. Only admins can do this.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      }
      if (!isBotAdmin) {
        return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • I'm not admin, dipshit.\n║  • Promote me or stop wasting\n║  • my time.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      }
      const responseList = await client.groupRequestParticipantsList(m.chat);
      if (responseList.length === 0) {
        return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  NO REQUESTS \n║  • \n║  • Wow, no one's dumb enough to\n║  • wanna join this trash group.\n║  • No requests to reject, moron.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      }
      for (const participant of responseList) {
        try {
          const response = await client.groupRequestParticipantsUpdate(
            m.chat,
            [participant.jid],
            "reject"
          );
          console.log(response);
        } catch (error) {
          console.error('Error rejecting participant:', error);
          return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • Screw-up alert! Couldn't reject\n║  • @${participant.jid.split('@')[0]}.\n║  • Fix your damn group, idiot.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`, { mentions: [participant.jid] });
        }
      }
      m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  REJECTED \n║  • \n║  • All those pathetic join requests?\n║  • REJECTED. Go cry about it, losers.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
    });
  };
  