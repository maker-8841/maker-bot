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
      name: 'fuck',
      aliases: ['screw', 'bang'],
      description: 'Send a savage reaction to a tagged or quoted user',
      run: async (context) => {
          const { client, m } = context;
          const fq = getFakeQuoted(m);
          try {
              const target = getTarget(m);
              if (!target) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Tag or quote someone first.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
              const tNum = target.split('@')[0];
              const sNum = m.sender.split('@')[0];
              if (links.fuck) {
                  try {
                      const buf = await getBuffer(links.fuck);
                      await client.sendMessage(m.chat, { sticker: buf }, { quoted: fq });
                      await client.sendMessage(m.chat, { text: `@${sNum} went off on @${tNum} 😤`, mentions: [m.sender, target] });
                      return;
                  } catch {}
              }
              const lines = [
                  `@${sNum} absolutely roasted @${tNum}. The audacity. 🔥`,
                  `@${sNum} just went full savage on @${tNum}. Someone's getting blocked. 😤`,
                  `@${sNum} told @${tNum} exactly what they think. No filter whatsoever. 💀`,
              ];
              await client.sendMessage(m.chat, {
                  text: `╔═✦「 Maker-Bot 」✦═╗\n║  • ${lines[Math.floor(Math.random() * lines.length)]}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`,
                  mentions: [m.sender, target]
              }, { quoted: fq });
          } catch {
              await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Command failed. Try again.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
      }
  };
  