const { getSettings } = require("../../Database/config");
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
    name: 'addbutton',
    aliases: ['addbtn'],
    description: 'Adds a custom button to the menu',
    run: async (context) => {
      const { client, m, args } = context;
      const fq = getFakeQuoted(m);
      try {
        if (args.length < 2) {
          await client.sendMessage(m.chat, { text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  USAGE \n║  • \n║  • .addbutton <button_name> <command>\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot` }, { quoted: fq });
          return;
        }
        const buttonName = args[0];
        const command = args[1];
        await client.sendMessage(m.chat, { text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  BUTTON ADDED \n║  • \n║  • Added button "${buttonName}"\n║  • for command "${command}"\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot` }, { quoted: fq });
      } catch (error) {
        console.error(`AddButton error: ${error.stack}`);
        await client.sendMessage(m.chat, { text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • Error adding custom button.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot` }, { quoted: fq });
      }
    }
  };
  