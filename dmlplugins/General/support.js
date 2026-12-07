const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
    const { client, m } = context;
    const fq = getFakeQuoted(m);
    const message = `╔═✦「 Maker-Bot 」✦═╗
  ║  Sᴜᴘᴘᴏʀᴛ Lɪɴᴋs 
║  •   ├ *Owner*
║  • https:
║  •   ├ *Channel Link*
║  • https:
║  •   ├ *Group*
║  • https:
  ╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot`;
    try {
      await client.sendMessage(
        m.chat,
        { text: message },
        { quoted: fq }
      );
    } catch (error) {
      console.error("Support command error:", error);
      await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • Failed to send support links.\n║  • Try again, you impatient fool.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
    }
  };
  