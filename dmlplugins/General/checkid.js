const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'checkid',
      aliases: ['cekid', 'getid', 'id', 'idch'],
      description: 'Get the JID of a WhatsApp group or channel from its invite link',
      run: async (context) => {
          const { client, m, prefix } = context;
          const fq = getFakeQuoted(m);
          try {
              const text = m.body.trim();
              const linkMatch = text.match(/https?:\/\/(chat\.whatsapp\.com|whatsapp\.com\/channel)\/[^\s]+/i);
              const link = linkMatch ? linkMatch[0] : null;
              if (!link) {
                  return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • Where's the link?\n║  • Example: ${prefix}checkid https://chat.whatsapp.com/xxxxx\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
              }
              await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
              let url;
              try {
                  url = new URL(link);
              } catch {
                  await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
                  return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • That's not a valid URL.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
              }
              if (url.hostname === 'chat.whatsapp.com' && /^\/[A-Za-z0-9]{20,}$/.test(url.pathname)) {
                  const code = url.pathname.replace(/^\/+/, '');
                  const res = await client.groupGetInviteInfo(code);
                  const id = res.id;
                  await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
                  await client.sendMessage(m.chat, {
                      interactiveMessage: {
                          header: `╔═✦「 Maker-Bot 」✦═╗\n   ║  Gʀᴏᴜᴘ Aɴᴀʟʏsɪs \n║  • \n║  • *Link:* ${link}\n║  • *Invite Code:* \`${code}\`\n║  • *Group ID:* \`${id}\`\n   ╚═✦══════════════✦═╝`,
                          footer: '©Powered by Maker-Bot',
                          buttons: [{
                              name: 'cta_copy',
                              buttonParamsJson: JSON.stringify({ display_text: '📋 Copy Group ID', copy_code: id })
                          }]
                      }
                  }, { quoted: fq });
              } else if (url.hostname === 'whatsapp.com' && url.pathname.startsWith('/channel/')) {
                  const code = url.pathname.split('/channel/')[1]?.split('/')[0];
                  if (!code) {
                      await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
                      return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • Invalid channel link format.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
                  }
                  const res = await client.newsletterMetadata('invite', code, 'GUEST');
                  const id = res.id;
                  await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
                  await client.sendMessage(m.chat, {
                      interactiveMessage: {
                          header: `╔═✦「 Maker-Bot 」✦═╗\n   ║  Cʜᴀɴɴᴇʟ Aɴᴀʟʏsɪs \n║  • \n║  • *Link:* ${link}\n║  • *Channel Code:* \`${code}\`\n║  • *Channel ID:* \`${id}\`\n   ╚═✦══════════════✦═╝`,
                          footer: '©Powered by Maker-Bot',
                          buttons: [{
                              name: 'cta_copy',
                              buttonParamsJson: JSON.stringify({ display_text: '📋 Copy Channel ID', copy_code: id })
                          }]
                      }
                  }, { quoted: fq });
              } else {
                  await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
                  return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • That's not a WhatsApp group or channel link.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
              }
          } catch (error) {
              console.error('CheckID error:', error);
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
              await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Cʀᴀsʜᴇᴅ \n║  • \n║  • Error: ${error.message}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
      }
  };
  