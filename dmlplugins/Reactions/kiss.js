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
      name: 'kiss',
      aliases: ['smooch', 'peck'],
      description: 'Kiss a tagged or quoted user',
      run: async (context) => {
          const { client, m } = context;
          const fq = getFakeQuoted(m);
          try {
              const target = getTarget(m);
              if (!target) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Tag or quote someone to kiss.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
              const tNum = target.split('@')[0];
              const sNum = m.sender.split('@')[0];
              if (links.kiss) {
                  try {
                      const buf = await getBuffer(links.kiss);
                      await client.sendMessage(m.chat, { sticker: buf }, { quoted: fq });
                      await client.sendMessage(m.chat, { text: `@${sNum} kissed @${tNum} 💋`, mentions: [m.sender, target] });
                      return;
                  } catch {}
              }
              const lines = [
                  `@${sNum} kissed @${tNum} and nobody asked. 💋`,
                  `@${sNum} planted one right on @${tNum}. Bold move. 😘`,
                  `@${sNum} kissed @${tNum}. The group just got awkward. 💋`,
              ];
              await client.sendMessage(m.chat, {
                  text: `╔═✦「 Maker-Bot 」✦═╗\n║  • ${lines[Math.floor(Math.random() * lines.length)]}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`,
                  mentions: [m.sender, target]
              }, { quoted: fq });
          } catch {
              await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Kiss failed. Try again.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
      }
  };
  