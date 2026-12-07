const { getWarnCount, addWarn, resetWarn, getGroupSettings } = require('../../Database/config');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'warn',
      alias: ['warns', 'warnlist'],
      description: 'Warn a group member',
      run: async (context) => {
          const { client, m, isAdmin, isBotAdmin } = context;
          const fq = getFakeQuoted(m);
          if (!m.isGroup) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Group only command.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          if (!isAdmin && !isBotAdmin) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Admin only.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          const target = m.quoted?.sender || m.mentionedJid?.[0];
          if (!target) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Reply to or mention the rat you wanna warn.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          const gs = await getGroupSettings(m.chat);
          const warnLimit = gs.warn_limit || 3;
          const userNum = target.split('@')[0].split(':')[0];
          const count = await addWarn(m.chat, userNum);
          if (count >= warnLimit) {
              await resetWarn(m.chat, userNum);
              try { await client.groupParticipantsUpdate(m.chat, [target], 'remove'); } catch {}
              return client.sendMessage(m.chat, {
                  text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  KICKED \n║  • @${userNum} hit \`${count}/${warnLimit}\` warns.\n║  • Bye bye rat 👋\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`,
                  mentions: [target]
              });
          }
          return client.sendMessage(m.chat, {
              text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  WARNED \n║  • @${userNum}\n║  • Warns: \`${count}/${warnLimit}\`\n║  • One more and it's the door.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`,
              mentions: [target]
          });
      }
  };
  