const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { S_WHATSAPP_NET } = require('@whiskeysockets/baileys');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'fullpp',
      aliases: ['setpp', 'setprofile'],
      run: async (context) => {
          await ownerMiddleware(context, async () => {
              const { client, m, msgDml, generateProfilePicture } = context;
              const fq = getFakeQuoted(m);
              try {
                  const fs = require('fs');
                  if (!msgDml) {
                      return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • REPLY TO AN IMAGE!\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
                  }
                  if (!msgDml.imageMessage) {
                      return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • THAT IS NOT AN IMAGE!\n║  • REPLY TO AN IMAGE!\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
                  }
                  const medis = await client.downloadAndSaveMediaMessage(msgDml.imageMessage);
                  const { img } = await generateProfilePicture(medis);
                  client.query({
                      tag: 'iq',
                      attrs: { target: undefined, to: S_WHATSAPP_NET, type: 'set', xmlns: 'w:profile:picture' },
                      content: [{ tag: 'picture', attrs: { type: 'image' }, content: img }]
                  });
                  fs.unlinkSync(medis);
                  m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  UPDATED \n║  • \n║  • Bot Profile Picture Updated.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
              } catch (error) {
                  m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • Failed to update profile photo.\n║  • ${error}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
              }
          });
      }
  };
  