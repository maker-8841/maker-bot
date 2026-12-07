module.exports = async (context, next) => {
      const { m, isBotAdmin } = context;
      if (!m.isGroup) {
          return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Gʀᴏᴜᴘ Oɴʟʏ \n║  • \n║  • This command only works in groups!\n║  • Private chat? For this? Pathetic.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      }
      if (!isBotAdmin) {
          return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Aᴅᴍɪɴ Rᴇϙᴜɪʀᴇᴅ \n║  • \n║  • I need admin rights to get the group link!\n║  • Make me admin or watch me do nothing.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      }
      await next();
  };