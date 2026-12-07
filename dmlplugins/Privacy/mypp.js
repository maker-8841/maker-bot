module.exports = async (context) => {
  const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
      await ownerMiddleware(context, async () => {
      const { client, m, text} = context;
      const fq = getFakeQuoted(m);
  if (!text) {
        m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Provide a setting to update, you clueless fool.\n║  • Example: mypp all\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
        return;
      }
  const availablepriv = ['all', 'contacts', 'contact_blacklist', 'none'];
  if (!availablepriv.includes(text)) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Pick from: ${availablepriv.join('/')}\n║  • It's not that hard.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
  await client.updateProfilePicturePrivacy(text)
          await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  PROFILE PIC \n║  • \n║  • Privacy updated to: *${text}*\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
  })
  }
  