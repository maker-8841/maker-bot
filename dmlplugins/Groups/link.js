const linkMiddleware = require('../../utils/botUtil/linkMiddleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      await linkMiddleware(context, async () => {
          const { client, m } = context;
          const fq = getFakeQuoted(m);
          await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
          try {
              let response = await client.groupInviteCode(m.chat);
              await client.sendText(m.chat,
  `╔═✦「 Maker-Bot 」✦═╗
  ║  GROUP LINK 
║  •   ├ https://chat.whatsapp.com/${response}
║  •   ├ Share this link to invite members.
║  • Link generated successfully.
  ╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot`,
              m, { detectLink: true });
              await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
          } catch (error) {
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
              console.error('Error generating group link:', error);
              await client.sendText(m.chat,
  `╔═✦「 Maker-Bot 」✦═╗
  ║  ERROR 
║  •   ├ Failed to generate group link.
║  • Try again later, fool.
  ╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot`,
              m);
          }
      });
  };
  