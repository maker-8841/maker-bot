const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      await ownerMiddleware(context, async () => {
          const { client, m, store } = context;
          const fq = getFakeQuoted(m);
          if (!m?.chat) return;
          if (m.chat.endsWith('@broadcast') || m.chat.endsWith('@newsletter')) {
              return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • Cannot archive this type of chat.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
          let lastMessages;
          if (store?.chats?.[m.chat] && Array.isArray(store.chats[m.chat]) && store.chats[m.chat].length) {
              lastMessages = store.chats[m.chat].slice(-1);
          }
          try {
              await client.chatModify(
                  {
                      archive: true,
                      lastMessages
                  },
                  m.chat
              );
              await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  ARCHIVED \n║  • \n║  • Chat archived.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          } catch (err) {
              console.error('Archive chat failed:', err);
              await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • Failed to archive chat.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
      });
  };
  