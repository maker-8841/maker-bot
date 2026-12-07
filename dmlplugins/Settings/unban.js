const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { getBannedUsers, unbanUser } = require('../../Database/config');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      await ownerMiddleware(context, async () => {
          const { client, m, args } = context;
          const fq = getFakeQuoted(m);
          let numberToUnban;
          if (m.quoted) {
              numberToUnban = m.quoted.sender;
          } else if (m.mentionedJid && m.mentionedJid.length > 0) {
              numberToUnban = m.mentionedJid[0];
          } else {
              numberToUnban = args[0];
          }
          if (!numberToUnban) {
              return await m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Provide a valid number or quote a user, genius.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
          }
          numberToUnban = numberToUnban.replace('@s.whatsapp.net', '').trim();
          const bannedUsers = await getBannedUsers();
          if (!bannedUsers.includes(numberToUnban)) {
              return await m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • This user wasn't even banned. What are you doing?\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
          }
          await unbanUser(numberToUnban);
          await client.sendMessage(m.chat, { react: { text: '⚙️', key: m.key } });
          await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  UNBAN \n║  • \n║  • ${numberToUnban} has been unbanned.\n║  • They better not mess up again.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      });
  };
  