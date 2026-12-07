const middleware = require('../../utils/botUtil/middleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'pin',
      aliases: ['pinmsg', 'unpin'],
      description: 'Pin or unpin a message in a group',
      run: async (context) => {
          await middleware(context, async () => {
              const { client, m, args } = context;
              const fq = getFakeQuoted(m);
              if (!m.quoted) {
                  return m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  PIN \n║  • \n║  • Quote a message to pin it,\n║  • you absolute muppet.\n   ╚═✦══════════════✦═╝\n   > ©𝐱𝐡_𝐜𝐥𝐢𝐧𝐭𝐨𝐧');
              }
              const isUnpin = (args[0] || '').toLowerCase() === 'unpin';
              const messageKey = {
                  id: m.quoted.id,
                  remoteJid: m.chat,
                  participant: m.quoted.sender
              };
              try {
                  await client.pinMessage(m.chat, messageKey, isUnpin ? 0 : 1);
                  await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  ${isUnpin ? 'UNPINNED' : 'PINNED'} \n║  • \n║  • Message ${isUnpin ? 'unpinned' : 'pinned'} successfully.\n   ╚═✦══════════════✦═╝\n   > ©𝐱𝐡_𝐜𝐥𝐢𝐧𝐭𝐨𝐧`);
              } catch (error) {
                  console.error('[PIN ERROR]', error?.message || error);
                  const msg = error?.message || String(error);
                  const isAuth = msg.includes('forbidden') || msg.includes('not-authorized') || msg.includes('403');
                  if (isAuth) {
                      await m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • Failed to pin. Make sure I\'m admin.\n   ╚═✦══════════════✦═╝\n   > ©𝐱𝐡_𝐜𝐥𝐢𝐧𝐭𝐨𝐧');
                  } else {
                      await m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • Pin failed: ' + msg.slice(0, 80) + '\n   ╚═✦══════════════✦═╝\n   > ©𝐱𝐡_𝐜𝐥𝐢𝐧𝐭𝐨𝐧');
                  }
              }
          });
      }
  };
  