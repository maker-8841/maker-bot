const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  const toBlockJid = (jid) => {
      if (!jid) return null;
      const user = jid.split('@')[0].split(':')[0].replace(/\D/g, '');
      if (!user) return null;
      return user + '@s.whatsapp.net';
  };
  module.exports = async (context) => {
      await ownerMiddleware(context, async () => {
          const { client, m, text } = context;
          const fq = getFakeQuoted(m);
          if (!m.quoted && (!m.mentionedJid || m.mentionedJid.length === 0) && !text) {
              return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • Tag or reply to a user to unblock.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
          const raw = m.mentionedJid?.[0] || m.quoted?.sender || text;
          const users = toBlockJid(raw);
          if (!users) {
              return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • Couldn't resolve that user's JID. 😤\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
          const parts = users.split('@')[0];
          await client.updateBlockStatus(users, 'unblock');
          await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  UNBLOCKED \n║  • \n║  • ${parts} is unblocked. Don't make\n║  • me regret this.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      });
  };
  