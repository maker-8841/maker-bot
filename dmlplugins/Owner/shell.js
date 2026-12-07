const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
  await ownerMiddleware(context, async () => {
      const { client, m, text, budy, Owner } = context;
      const fq = getFakeQuoted(m);
      try {
        if (!text) {
          return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • No command provided. Provide a\n║  • valid shell command, fool.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
        }
        const { exec } = require("child_process");
        exec(text, (err, stdout, stderr) => {
          if (err) {
            return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  SHELL ERROR \n║  • \n║  • ${err.message}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
          if (stderr) {
            return m.reply(stderr);
          }
          if (stdout) {
            return m.reply(stdout);
          }
        });
      } catch (error) {
        await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  SHELL ERROR \n║  • \n║  • An error occurred while running\n║  • the shell command.\n║  • ${error}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      }
                    })
  }
  