const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      const { client, m, groupMetadata, text } = context;
      const fq = getFakeQuoted(m);
      if (!m.isGroup) return client.sendMessage(m.chat, { text: `╔═✦「 Maker-Bot 」✦═╗\n║  • Command meant for groups.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot` }, { quoted: fq });
      const normalizeJid = (jid) => {
          if (!jid) return '';
          return jid.split('@')[0].split(':')[0].replace(/\D/g, '') + '@s.whatsapp.net';
      };
      try {
          const participants = (groupMetadata?.participants || []);
          const mentions = participants.map(p => normalizeJid(p.jid || p.id)).filter(Boolean);
          const txt = [
              `╔═✦「 Maker-Bot 」✦═╗`,
              `║  TAG ALL `,
              `├ `,
              `├ Message: ${text ? text : 'No Message!'}`,
              `├ `,
              ...mentions.map(id => `├ @${id.split('@')[0]}`),
              `╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
          ].join('\n   ');
          await client.sendMessage(m.chat, { text: txt, mentions }, { quoted: fq });
      } catch (error) {
          await client.sendMessage(m.chat, { text: `╔═✦「 Maker-Bot 」✦═╗\n║  • Failed to tag participants.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot` }, { quoted: fq });
      }
  };
  