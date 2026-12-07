const { getBuffer } = require('../../lib/botFunctions');
  const links = require('./links');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  const getTarget = (m) => {
      const jid = (m.mentionedJid && m.mentionedJid[0]) || (m.quoted && m.quoted.sender) || null;
      if (!jid) return null;
      if (!jid.includes('@s.whatsapp.net') && !jid.includes('@lid')) return null;
      return jid;
  };
  module.exports = {
      name: 'slap',
      aliases: ['smack', 'hit'],
      description: 'Slap a tagged or quoted user',
      run: async (context) => {
          const { client, m } = context;
          const fq = getFakeQuoted(m);
          try {
              const target = getTarget(m);
              if (!target) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Tag or quote someone to slap.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
              const tNum = target.split('@')[0];
              const sNum = m.sender.split('@')[0];
              if (links.slap) {
                  try {
                      const buf = await getBuffer(links.slap);
                      await client.sendMessage(m.chat, { sticker: buf }, { quoted: fq });
                      await client.sendMessage(m.chat, { text: `@${sNum} slapped @${tNum} 💥`, mentions: [m.sender, target] });
                      return;
                  } catch {}
              }
              const lines = [
                  `@${sNum} slapped @${tNum} so hard their Wi-Fi disconnected. 💥`,
                  `@${sNum} slapped @${tNum} into next week. 👋`,
                  `@${sNum} gave @${tNum} a slap that echoed through the whole chat. 😤`,
              ];
              await client.sendMessage(m.chat, {
                  text: `╔═✦「 Maker-Bot 」✦═╗\n║  • ${lines[Math.floor(Math.random() * lines.length)]}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`,
                  mentions: [m.sender, target]
              }, { quoted: fq });
          } catch {
              await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Slap failed. Try again.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
      }
  };
  