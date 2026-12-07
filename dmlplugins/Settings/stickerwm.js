const { getSettings, updateSetting } = require('../../Database/config');
  const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      await ownerMiddleware(context, async () => {
          const { client, m, args } = context;
          const fq = getFakeQuoted(m);
          const newStickerWM = args.join(" ") || null;
          let settings = await getSettings();
          if (!settings) {
              return await m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Settings not found. Something's seriously broken.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
          }
          if (newStickerWM !== null) {
              if (newStickerWM === 'null') {
                  if (!settings.packname) {
                      return await m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Bot already has no sticker watermark, genius.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
                  }
                  await updateSetting('packname', '');
                  await client.sendMessage(m.chat, { react: { text: '⚙️', key: m.key } });
                  await m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Sticker watermark removed. Happy now?\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
              } else {
                  if (settings.packname === newStickerWM) {
                      return await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Watermark already set to: ${newStickerWM}\n║  • Stop wasting my time.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
                  }
                  await updateSetting('packname', newStickerWM);
                  await client.sendMessage(m.chat, { react: { text: '⚙️', key: m.key } });
                  await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  STICKER WM \n║  • \n║  • Watermark updated to: ${newStickerWM}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
              }
          } else {
              await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  STICKER WM \n║  • \n║  • Current watermark: ${settings.packname || 'None set'}\n║  • \n║  • Use '${settings.prefix}stickerwm null' to remove\n║  • Use '${settings.prefix}stickerwm <text>' to set\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
      });
  };
  