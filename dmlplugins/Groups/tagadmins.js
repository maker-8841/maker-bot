const middleware = require('../../utils/botUtil/middleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  const normalizeJid = (jid) => {
      if (!jid) return '';
      return jid.split(':')[0].replace(/\D/g, '') + '@s.whatsapp.net';
  };
  module.exports = {
      name: 'tagadmins',
      aliases: ['tagadminto', 'pingjidmins', 'calladmins'],
      description: 'Mentions all admins in the group',
      run: async (context) => {
          await middleware(context, async () => {
              const { client, m, text, groupMetadata } = context;
              const fq = getFakeQuoted(m);
              if (!m.isGroup) return client.sendMessage(m.chat, { text: `╔═✦「 Maker-Bot 」✦═╗\n║  • Group only command.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot` }, { quoted: fq });
              try {
                  const participants = groupMetadata?.participants || [];
                  const admins = participants.filter(p => p.admin === 'admin' || p.admin === 'superadmin');
                  const mentions = admins.map(p => normalizeJid(p.jid || p.id)).filter(Boolean);
                  if (!mentions.length) return client.sendMessage(m.chat, { text: `╔═✦「 Maker-Bot 」✦═╗\n║  • No admins found in this group.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot` }, { quoted: fq });
                  const txt = [
                      `╔═✦「 Maker-Bot 」✦═╗`,
                      `║  ADMINS `,
                      `├ `,
                      text ? `├ ${text}` : `├ Calling all admins 📢`,
                      `├ `,
                      ...mentions.map(id => `├ @${id.split('@')[0]}`),
                      `╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
                  ].join('\n   ');
                  await client.sendMessage(m.chat, { text: txt, mentions }, { quoted: fq });
              } catch (err) {
                  await client.sendMessage(m.chat, { text: `╔═✦「 Maker-Bot 」✦═╗\n║  • Failed to fetch admins.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot` }, { quoted: fq });
              }
          });
      }
  };
  