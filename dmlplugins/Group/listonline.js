const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'listonline',
      aliases: ['onlinelist', 'whosonline', 'online'],
      description: 'List group members who are currently online',
      run: async (context) => {
          const { client, m, IsGroup } = context;
          const fq = getFakeQuoted(m);
          if (!IsGroup) {
              return client.sendMessage(m.chat, {
                  text: '╔═✦「 Maker-Bot 」✦═╗\n   ║  Oɴʟɪɴᴇ Lɪsᴛ \n║  • \n║  • This only works in groups, genius.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot'
              }, { quoted: fq });
          }
          try {
              await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
              const meta = await client.groupMetadata(m.chat);
              const participants = meta.participants || [];
              const onlineList = [];
              for (const p of participants.slice(0, 20)) {
                  try {
                      const status = await client.fetchStatus(p.id).catch(() => null);
                      if (status?.status?.includes('online') || status?.setAt?.getTime() > Date.now() - 5 * 60 * 1000) {
                          onlineList.push(p.id);
                      }
                  } catch {}
              }
              await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
              const body = onlineList.length > 0
                  ? onlineList.map((j, i) => `├ [${i+1}] @${j.split('@')[0]}`).join('\n   ')
                  : '├ Nobody is online right now. Dead group.';
              return client.sendMessage(m.chat, {
                  text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  Oɴʟɪɴᴇ Mᴇᴍʙᴇʀs \n║  • \n   ${body}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`,
                  mentions: onlineList
              }, { quoted: fq });
          } catch {
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
              return client.sendMessage(m.chat, { text: '╔═✦「 Maker-Bot 」✦═╗\n   ║  Oɴʟɪɴᴇ Lɪsᴛ \n║  • \n║  • Couldn\'t fetch online members.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot' }, { quoted: fq });
          }
      }
  };
  