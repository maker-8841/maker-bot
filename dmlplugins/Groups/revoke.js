const middleware = require('../../utils/botUtil/middleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      await middleware(context, async () => {
          const { client, m, groupMetadata } = context;
          const fq = getFakeQuoted(m);
  await client.groupRevokeInvite(m.chat);
     await client.sendText(m.chat, `╔═✦「 Maker-Bot 」✦═╗\n   ║  REVOKED \n║  • \n║  • Group link revoked!\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`, m);
     let response = await client.groupInviteCode(m.chat);
   client.sendText(m.sender, `╔═✦「 Maker-Bot 」✦═╗\n   ║  NEW LINK \n║  • \n║  • https://chat.whatsapp.com/${response}\n║  • \n║  • New group link for ${groupMetadata.subject}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`, m, { detectLink: true });
   client.sendText(m.chat, `╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • Sent you the new group link in private!\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`, m);
  })
  }
  