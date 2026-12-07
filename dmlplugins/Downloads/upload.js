const { uploadToUrl } = require('../../lib/toUrl');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      const { client, m } = context;
      const fq = getFakeQuoted(m);
      try {
          const q = m.quoted ? m.quoted : m;
          const mime = (q.msg || q).mimetype || '';
          if (!mime) return m.reply("╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • Quote or send a media file to upload.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
          const mediaBuffer = await q.download();
          if (mediaBuffer.length > 256 * 1024 * 1024) {
              return m.reply("╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • File too large! Max 256MB.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
          }
          await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
          const ext = mime.split('/')[1] || 'bin';
          const link = await uploadToUrl(mediaBuffer, ext);
          const fileSizeMB = (mediaBuffer.length / (1024 * 1024)).toFixed(2);
          await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
          m.reply(
              `╔═✦「 Maker-Bot 」✦═╗\n   ` +
              `║  Uᴘʟᴏᴀᴅ Dᴏɴᴇ \n   ` +
              `├\n   ` +
              `├ 🔗 *Link:* ${link}\n   ` +
              `├ 📁 *Size:* ${fileSizeMB} MB\n   ` +
              `╚═✦══════════════✦═╝\n   ` +
              `> ©Powered by Maker-Bot`
          );
      } catch (err) {
          await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
          m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Uᴘʟᴏᴀᴅ Eʀʀᴏʀ \n║  • \n║  • ${err.message}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      }
  };
  