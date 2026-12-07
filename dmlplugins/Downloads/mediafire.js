module.exports = async (context) => {
  const { client, m, text, botname  } = context;
  const fq = getFakeQuoted(m);
  const axios = require('axios');
  const cheerio = require('cheerio');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  async function MediaFire(url, options) {
    try {
      let mime;
      options = options ? options : {};
      const res = await axios.get(url, options);
      const $ = cheerio.load(res.data);
      const hasil = [];
      const link = $('a#downloadButton').attr('href');
      const size = $('a#downloadButton').text().replace('Download', '').replace('(', '').replace(')', '').replace('\n   ', '').replace('\n   ', '').replace('                         ', '');
      const seplit = link.split('/');
      const nama = seplit[5];
      mime = nama.split('.');
      mime = mime[1];
      hasil.push({ nama, mime, size, link });
      return hasil;
    } catch (err) {
      return err;
    }
  }
  if (!text) return m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Provide a MediaFire link, you lazy bum!\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
  if (!text.includes('mediafire.com')) {
          return m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • That doesn't look like a MediaFire link, genius.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
      }
  await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
  try {
          const fileInfo = await MediaFire(text);
  if (!fileInfo || !fileInfo.length) {
      return m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • File no longer exists on MediaFire. Too slow!\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
  }
          await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
          await client.sendMessage(
              m.chat,
              {
                  document: {
                      url: fileInfo[0].link,
                  },
                  fileName: fileInfo[0].nama,
                  mimetype: fileInfo[0].mime,
                  caption: `╔═✦「 Maker-Bot 」✦═╗\n   ║  MEDIAFIRE DL \n║  • \n║  • File: ${fileInfo[0].nama}\n║  • Downloaded by ${botname}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`,
              },
              { quoted: fq }
     );
  } catch (error) {
          await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
          m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  MEDIAFIRE ERROR \n║  • \n║  • Download failed, not my fault.\n║  • ${error}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      }
  }
  