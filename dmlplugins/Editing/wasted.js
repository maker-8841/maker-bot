const { Sticker, createSticker, StickerTypes } = require('wa-sticker-formatter')
  let canvacord = null; try { canvacord = require("canvacord"); } catch {}
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
          const { client, m, Tag, botname } = context;
          const fq = getFakeQuoted(m);
  let cap = `╔═✦「 Maker-Bot 」✦═╗\n   ║  WASTED \n║  • \n║  • Converted By ${botname}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`;
  await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
  try {
          if (m.quoted) {
              try {
                  img = await client.profilePictureUrl(m.quoted.sender, 'image')
              } catch {
                  img = "https://telegra.ph/file/9521e9ee2fdbd0d6f4f1c.jpg"
              }
                          result = await canvacord.Canvacord.wasted(img);
          } else if (Tag) {
              try {
                  ppuser = await client.profilePictureUrl(Tag[0] || m.sender, 'image')
              } catch {
                  ppuser = 'https://telegra.ph/file/9521e9ee2fdbd0d6f4f1c.jpg'
              }
                          result = await canvacord.Canvacord.wasted(ppuser);
          }
          let sticker = new Sticker(result, {
              pack: `Triggred`,
              author:"" ,
              categories: ['🤩', '🎉'],
              id: '12345',
              quality: 75,
              background: 'transparent'
          })
          const stikk = await sticker.toBuffer()
         await client.sendMessage(m.chat, {sticker: stikk}, { quoted: fq })
         await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
  } catch (e) {
  await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
  m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • Something wrong occured.\n║  • Try again, loser.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot')
  }
      }