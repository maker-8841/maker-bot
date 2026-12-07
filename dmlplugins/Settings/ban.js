const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { getSettings, banUser, getBannedUsers, getSudoUsers } = require('../../Database/config');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      await ownerMiddleware(context, async () => {
          const { client, m, args } = context;
          const fq = getFakeQuoted(m);
          let settings = await getSettings();
          if (!settings) {
              return await m.reply(
                  `╔═✦「 Maker-Bot 」✦═╗\n   ` +
                  `║  BAN \n   ` +
                  `├\n   ` +
                  `├ Settings not found, you broke something.\n   ` +
                  `╚═✦══════════════✦═╝\n   ` +
                  `> ©Powered by Maker-Bot`
              );
          }
          const sudoUsers = await getSudoUsers();
          let numberToBan;
          if (m.quoted) {
              numberToBan = m.quoted.sender;
          } else if (m.mentionedJid && m.mentionedJid.length > 0) {
              numberToBan = m.mentionedJid[0];
          } else {
              numberToBan = args[0];
          }
          if (!numberToBan) {
              return await m.reply(
                  `╔═✦「 Maker-Bot 」✦═╗\n   ` +
                  `║  BAN \n   ` +
                  `├\n   ` +
                  `├ Please provide a valid number or quote a user, moron.\n   ` +
                  `╚═✦══════════════✦═╝\n   ` +
                  `> ©Powered by Maker-Bot`
              );
          }
          if (numberToBan.includes('@s.whatsapp.net')) {
              numberToBan = numberToBan.split('@')[0];
          }
          if (sudoUsers.includes(numberToBan)) {
              return await m.reply(
                  `╔═✦「 Maker-Bot 」✦═╗\n   ` +
                  `║  BAN \n   ` +
                  `├\n   ` +
                  `├ You cannot ban a Sudo User, you absolute fool!\n   ` +
                  `╚═✦══════════════✦═╝\n   ` +
                  `> ©Powered by Maker-Bot`
              );
          }
          const bannedUsers = await getBannedUsers();
          if (bannedUsers.includes(numberToBan)) {
              return await m.reply(
                  `╔═✦「 Maker-Bot 」✦═╗\n   ` +
                  `║  BAN \n   ` +
                  `├\n   ` +
                  `├ This user is already banned, genius.\n   ` +
                  `╚═✦══════════════✦═╝\n   ` +
                  `> ©Powered by Maker-Bot`
              );
          }
          await banUser(numberToBan);
          await client.sendMessage(m.chat, { react: { text: '⚙️', key: m.key } });
          await m.reply(
              `╔═✦「 Maker-Bot 」✦═╗\n   ` +
              `║  BAN \n   ` +
              `├\n   ` +
              `├ ${numberToBan} has been banned. Get wrecked!\n   ` +
              `╚═✦══════════════✦═╝\n   ` +
              `> ©Powered by Maker-Bot`
          );
      });
  };
  