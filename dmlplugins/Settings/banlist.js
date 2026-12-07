const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { getBannedUsers } = require('../../Database/config');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      await ownerMiddleware(context, async () => {
          const { m } = context;
          const fq = getFakeQuoted(m);
          const bannedUsers = await getBannedUsers();
          if (!bannedUsers || bannedUsers.length === 0) {
              return await m.reply(
                  `╔═✦「 Maker-Bot 」✦═╗\n   ` +
                  `║  BAN LIST \n   ` +
                  `├\n   ` +
                  `├ There are no banned users at the moment.\n   ` +
                  `╚═✦══════════════✦═╝\n   ` +
                  `> ©Powered by Maker-Bot`
              );
          }
          const list = bannedUsers.map((num, index) => `├ ${index + 1}. ${num}`).join('\n   ');
          await m.reply(
              `╔═✦「 Maker-Bot 」✦═╗\n   ` +
              `║  BAN LIST \n   ` +
              `├\n   ` +
              `${list}\n   ` +
              `╚═✦══════════════✦═╝\n   ` +
              `> ©Powered by Maker-Bot`
          );
      });
  };
  