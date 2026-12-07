const middleware = require('../../utils/botUtil/middleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      await middleware(context, async () => {
          const { client, m } = context;
          const fq = getFakeQuoted(m);
          await client.groupSettingUpdate(m.chat, 'not_announcement');
          m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  OPENED \n║  • \n║  • Group opened. Talk your trash.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      });
  };
  