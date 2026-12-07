const middleware = require('../../utils/botUtil/middleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      await middleware(context, async () => {
          const { client, m } = context;
          const fq = getFakeQuoted(m);
          await client.groupSettingUpdate(m.chat, 'announcement');
                  m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  CLOSED \n║  • \n║  • Group closed. Shut up now.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      });
  };
  