const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
    const { client, m, chatUpdate, store, isBotAdmin, isAdmin } = context;
    const fq = getFakeQuoted(m);
    if (!m.isGroup) {
      return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • Yo, dumbass, this command's\n║  • for groups only.\n║  • Stop screwing around.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
    }
    if (!isAdmin) {
      return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • Nice try, loser. You need\n║  • admin powers to pull this off.\n║  • Get lost.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
    }
    if (!isBotAdmin) {
      return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • I ain't got admin rights, moron.\n║  • Make me admin or quit\n║  • wasting my time.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
    }
    const responseList = await client.groupRequestParticipantsList(m.chat);
    if (responseList.length === 0) {
      return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  NO REQUESTS \n║  • \n║  • What a surprise, no one's\n║  • begging to join this dumpster fire.\n║  • No pending requests, idiot.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
    }
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
    for (const participant of responseList) {
      try {
        const response = await client.groupRequestParticipantsUpdate(
          m.chat,
          [participant.jid],
          "approve"
        );
        console.log(response);
      } catch (error) {
        console.error('Error approving participant:', error);
        return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • Shit hit the fan, couldn't approve\n║  • @${participant.jid.split('@')[0]}.\n║  • Fix your group, dumbass.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`, { mentions: [participant.jid] });
      }
    }
    m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  APPROVED \n║  • \n║  • Ugh, fine, all the desperate\n║  • wannabes got approved.\n║  • Happy now, you pest?\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
  };
  