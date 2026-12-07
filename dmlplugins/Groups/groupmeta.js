const middleware = require('../../utils/botUtil/middleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      await middleware(context, async () => {
          const { client, m, text, prefix, pict } = context;
          const fq = getFakeQuoted(m);
          await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
          const args = text.trim().split(/ +/);
          const command = args[0]?.toLowerCase() || '';
          const newText = args.slice(1).join(' ').trim();
          switch (command) {
              case 'setgroupname':
                  if (!newText) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  USAGE \n║  • \n║  • Yo, give me a new group name!\n║  • Usage: ${prefix}setgroupname <new name>\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
                  if (newText.length > 100) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • Group name can't be longer\n║  • than 100 characters, genius!\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
                  try {
                      await client.groupUpdateSubject(m.chat, newText);
                      await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
                  await client.sendMessage(m.chat, { text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  UPDATED \n║  • \n║  • Group name set to "${newText}".\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot` }, { quoted: fq });
                  } catch (error) {
                      await client.sendMessage(m.chat, { text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  FAILED \n║  • \n║  • Failed to update group name.\n║  • Make sure I'm an admin.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot` }, { quoted: fq });
                  }
                  break;
              case 'setgroupdesc':
                  if (!newText) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  USAGE \n║  • \n║  • Gimme a new description!\n║  • Usage: ${prefix}setgroupdesc <new description>\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
                  try {
                      await client.groupUpdateDescription(m.chat, newText);
                      await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
                  await client.sendMessage(m.chat, { text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  UPDATED \n║  • \n║  • Group description updated.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot` }, { quoted: fq });
                  } catch (error) {
                      await client.sendMessage(m.chat, { text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  FAILED \n║  • \n║  • Couldn't update the description.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot` }, { quoted: fq });
                  }
                  break;
              case 'setgrouprestrict':
                  const action = newText.toLowerCase();
                  if (!['on', 'off'].includes(action)) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  USAGE \n║  • \n║  • Usage: ${prefix}setgrouprestrict <on|off>\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
                  try {
                      const restrict = action === 'on';
                      await client.groupSettingUpdate(m.chat, restrict ? 'locked' : 'unlocked');
                      await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
                  await client.sendMessage(m.chat, { text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  UPDATED \n║  • \n║  • Group editing is now\n║  • ${restrict ? 'locked to admins only' : 'open to all members'}.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot` }, { quoted: fq });
                  } catch (error) {
                      await client.sendMessage(m.chat, { text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  FAILED \n║  • \n║  • Failed to update group settings.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot` }, { quoted: fq });
                  }
                  break;
              default:
                  await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  INVALID \n║  • \n║  • Invalid groupmeta command!\n║  • Use ${prefix}setgroupname,\n║  • ${prefix}setgroupdesc, or\n║  • ${prefix}setgrouprestrict\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
      });
  };
  