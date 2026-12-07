const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { getSettings, getSudoUsers, removeSudoUser } = require('../../Database/config');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      await ownerMiddleware(context, async () => {
          const { client, m, args } = context;
          const fq = getFakeQuoted(m);
          let numberToRemove;
          if (m.quoted) {
              numberToRemove = m.quoted.sender.split('@')[0];
          } else if (m.mentionedJid && m.mentionedJid.length > 0) {
              numberToRemove = m.mentionedJid[0].split('@')[0];
          } else {
              numberToRemove = args[0];
          }
          if (!numberToRemove || !/^\d+$/.test(numberToRemove)) {
              return await m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Provide a valid number or quote a user, genius.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
          }
          const settings = await getSettings();
          if (!settings) {
              return await m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Settings not found. Something's seriously broken.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
          }
          const sudoUsers = await getSudoUsers();
          if (!sudoUsers.includes(numberToRemove)) {
              return await m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • This number isn't even a sudo user, idiot.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
          }
          await removeSudoUser(numberToRemove);
          await client.sendMessage(m.chat, { react: { text: '⚙️', key: m.key } });
          await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  DELSUDO \n║  • \n║  • ${numberToRemove} removed from Sudo Users.\n║  • Power revoked. Sucks to be them.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      });
  };
  