const axios = require('axios');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      const { client, mime, m, text, botname } = context;
      const fq = getFakeQuoted(m);
      if (m.quoted && /image/.test(mime)) {
          const buffer = await m.quoted.download();
          const base64Image = buffer.toString('base64');
          await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
          try {
              const response = await axios.post("https://negro.consulting/api/process-image", {
                  filter: "hitam",
                  imageData: "data:image/png;base64," + base64Image
              });
              const resultBuffer = Buffer.from(
                  response.data.processedImageUrl.replace("data:image/png;base64,", ""),
                  "base64"
              );
              await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
              await client.sendMessage(m.chat, {
                  image: resultBuffer,
                  caption: `╔═✦「 Maker-Bot 」✦═╗\n   ║  NEGRO FILTER \n║  • \n║  • Done! Your image now has the\n║  • *black* filter applied.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
              }, { quoted: fq });
          } catch (error) {
              console.error('Error while processing image:', error);
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
              await m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • Image processing failed. Try again.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
          }
      } else {
          await m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  NEGRO \n║  • \n║  • Quote an image and type *negro*\n║  • to apply the black filter, genius.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
      }
  };
  