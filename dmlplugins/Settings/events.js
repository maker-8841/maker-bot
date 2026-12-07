const { getSettings, getGroupSettings, updateGroupSetting } = require('../../Database/config');
  const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
    await ownerMiddleware(context, async () => {
      const { client, m, args, prefix } = context;
      const fq = getFakeQuoted(m);
      const jid = m.chat;
      const formatStylishReply = (message) => {
        return `╔═✦「 Maker-Bot 」✦═╗\n║  • ${message}\n   ╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot`;
      };
      try {
        if (!jid.endsWith('@g.us')) {
          return await client.sendMessage(
            m.chat,
            { text: formatStylishReply("Yo, dumbass! 😈 This command only works in groups, not your sad DMs. 🖕") },
            { quoted: fq, ad: true }
          );
        }
        const settings = await getSettings();
        if (!settings || Object.keys(settings).length === 0) {
          return await client.sendMessage(
            m.chat,
            { text: formatStylishReply("Database is fucked, no settings found. Fix it, loser. 💀") },
            { quoted: fq, ad: true }
          );
        }
        const value = args[0]?.toLowerCase();
        let groupSettings = await getGroupSettings(jid);
        console.log('Maker-Bot: Group settings for', jid, ':', groupSettings);
        let isEnabled = groupSettings?.events === true || groupSettings?.events === 'true';
        if (value === 'on' || value === 'off') {
          const action = value === 'on';
          if (isEnabled === action) {
            return await client.sendMessage(
              m.chat,
              {
                text: formatStylishReply(
                  `Yo, genius! 😈 Events are already ${value.toUpperCase()} in this group! Stop wasting my time, moron. 🖕`
                ),
              },
              { quoted: fq, ad: true }
            );
          }
          await updateGroupSetting(jid, 'events', action);
          await client.sendMessage(m.chat, { react: { text: '⚙️', key: m.key } });
          return await client.sendMessage(
            m.chat,
            {
              text: formatStylishReply(
                `Events ${value.toUpperCase()}! 🔥 ${action ? 'Group events are live, let’s make some chaos! 💥' : 'Events off, you boring loser. 😴'}`
              ),
            },
            { quoted: fq, ad: true }
          );
        }
        const buttons = [
          { buttonId: `${prefix}events on`, buttonText: { displayText: 'ON 🥶' }, type: 1 },
          { buttonId: `${prefix}events off`, buttonText: { displayText: 'OFF 😴' }, type: 1 },
        ];
        await client.sendMessage(
          m.chat,
          {
            text: formatStylishReply(
              `Events Status: ${isEnabled ? 'ON 🥶' : 'OFF 😴'}. Pick a vibe, noob! 😈`
            ),
            buttons,
            headerType: 1,
            viewOnce: true,
          },
          { quoted: fq, ad: true }
        );
      } catch (error) {
        console.error('Maker-Bot: Error in events.js:', error.stack);
        await client.sendMessage(
          m.chat,
          {
            text: formatStylishReply(
              `Shit broke, couldn’t update events. Database error: ${error.message}. Try later, moron. 💀`
            ),
          },
          { quoted: fq, ad: true }
        );
      }
    });
  };