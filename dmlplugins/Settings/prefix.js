const { getSettings, updateSetting } = require('../../Database/config');
  const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
    await ownerMiddleware(context, async () => {
      const { client, m, args } = context;
      const fq = getFakeQuoted(m);
      const newPrefix = args[0];
      const settings = await getSettings();
      if (newPrefix === 'null') {
        if (!settings.prefix) {
          return await m.reply(
            `╔═✦「 Maker-Bot 」✦═╗\n   ` +
            `├ Already prefixless, you clueless twit! 😈\n   ` +
            `├ Stop wasting my time! 🖕\n   ` +
            `╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot`
          );
        }
        await updateSetting('prefix', '');
        await client.sendMessage(m.chat, { react: { text: '⚙️', key: m.key } });
        await m.reply(
          `╔═✦「 Maker-Bot 」✦═╗\n   ` +
          `├ Prefix obliterated! 🔥\n   ` +
          `├ I’m prefixless now, bow down! 😈\n   ` +
          `╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot`
        );
      } else if (newPrefix) {
        if (settings.prefix === newPrefix) {
          return await m.reply(
            `╔═✦「 Maker-Bot 」✦═╗\n   ` +
            `├ Prefix is already ${newPrefix}, moron! 😈\n   ` +
            `├ Try something new, fool! 🥶\n   ` +
            `╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot`
          );
        }
        await updateSetting('prefix', newPrefix);
        await client.sendMessage(m.chat, { react: { text: '⚙️', key: m.key } });
        await m.reply(
          `╔═✦「 Maker-Bot 」✦═╗\n   ` +
          `├ New prefix set to ${newPrefix}! 🔥\n   ` +
          `├ Obey the new order, king! 😈\n   ` +
          `╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot`
        );
      } else {
        await m.reply(
          `╔═✦「 Maker-Bot 」✦═╗\n   ` +
          `├ Current Prefix: ${settings.prefix || 'No prefix, peasant! 🥶'}\n   ` +
          `├ Use "${settings.prefix || '.'}prefix null" to go prefixless or "${settings.prefix || '.'}prefix <symbol>" to set one, noob!\n   ` +
          `╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot`
        );
      }
    });
  };