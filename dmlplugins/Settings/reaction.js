const { getSettings, updateSetting } = require('../../Database/config');
  const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
    await ownerMiddleware(context, async () => {
      const { client, m, args } = context;
      const fq = getFakeQuoted(m);
      try {
        const settings = await getSettings();
        const prefix = settings.prefix || '.';
        const newEmoji = args[0];
        const currentEmoji = settings.autolikeemoji || 'random';
        if (newEmoji) {
          if (newEmoji === 'random') {
            if (currentEmoji === 'random') {
              await m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Already using random emojis, you brain-dead fool!\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
              return;
            }
            await updateSetting('autolikeemoji', 'random');
            await client.sendMessage(m.chat, { react: { text: '⚙️', key: m.key } });
            await m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Reaction emoji set to random! Happy now?\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
          } else {
            if (currentEmoji === newEmoji) {
              await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Already using ${newEmoji} emoji, moron!\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
              return;
            }
            await updateSetting('autolikeemoji', newEmoji);
            await client.sendMessage(m.chat, { react: { text: '⚙️', key: m.key } });
            await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Reaction emoji set to ${newEmoji}!\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
          return;
        }
        const currentText = currentEmoji === 'random' ? 'Random emojis' : `${currentEmoji} emoji`;
        await client.sendMessage(m.chat, {
          interactiveMessage: {
            header: `╔═✦「 Maker-Bot 」✦═╗\n   ║  REACTION SETTINGS \n║  • \n║  • Current: ${currentText}\n║  • \n║  • Use "${prefix}reaction random" for random\n║  • Use "${prefix}reaction <emoji>" for specific\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`,
            buttons: [
              {
                name: "quick_reply",
                buttonParamsJson: JSON.stringify({
                  display_text: "RANDOM",
                  id: `${prefix}reaction random`
                })
              },
              {
                name: "quick_reply",
                buttonParamsJson: JSON.stringify({
                  display_text: "LOVE",
                  id: `${prefix}reaction ❤️`
                })
              },
              {
                name: "quick_reply",
                buttonParamsJson: JSON.stringify({
                  display_text: "FIRE",
                  id: `${prefix}reaction 🔥`
                })
              },
              {
                name: "quick_reply",
                buttonParamsJson: JSON.stringify({
                  display_text: "LAUGH",
                  id: `${prefix}reaction 😂`
                })
              }
            ]
          }
        }, { quoted: fq });
      } catch (error) {
        console.error('Reaction command error:', error);
        await m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Failed to update reaction settings. Something's broken.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
      }
    });
  };
  