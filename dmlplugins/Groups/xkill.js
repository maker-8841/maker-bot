const middleware = require('../../utils/botUtil/middleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      await middleware(context, async () => {
          const { client, m, isBotAdmin } = context;
          const fq = getFakeQuoted(m);
          if (!m.isGroup) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • This command is meant for groups.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          if (!isBotAdmin) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • I need admin privileges.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          const normalizeJid = (jid) => {
              if (!jid) return '';
              return jid.split('@')[0].split(':')[0].replace(/\D/g, '') + '@s.whatsapp.net';
          };
          const groupMetadata = await client.groupMetadata(m.chat);
          const participants = groupMetadata.participants;
          const botJid = normalizeJid(client.user.id);
          const senderJid = normalizeJid(m.sender);
          const usersToKick = participants.filter(p => {
              const pJid = normalizeJid(p.jid || p.id);
              return pJid !== botJid && pJid !== senderJid;
          });
          await client.sendMessage(m.chat, { react: { text: '⚠️', key: m.key } });
          await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  TERMINATION \n║  • \n║  • GROUP TERMINATION INITIATED\n║  • Removing ${usersToKick.length} participants.\n║  • The group will be renamed.\n║  • THIS PROCESS CANNOT BE STOPPED.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          try { await client.groupUpdateSubject(m.chat, "Proven Useless🦄🚮"); } catch (e) {}
          try { await client.groupUpdateDescription(m.chat, "Terminated by Maker-Bot\n   \n   A collection of digital disappointments. Your contributions were as valuable as your existence—negligible."); } catch (e) {}
          try { await client.groupRevokeInvite(m.chat); } catch (e) {}
          try { await client.groupSettingUpdate(m.chat, 'announcement'); } catch (e) {}
          for (const p of usersToKick) {
              try {
                  const jid = normalizeJid(p.jid || p.id);
                  await client.groupParticipantsUpdate(m.chat, [jid], 'remove');
                  await new Promise(res => setTimeout(res, 500));
              } catch (e) {}
          }
          await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
          await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  COMPLETE \n║  • \n║  • TERMINATION COMPLETE\n║  • All participants removed.\n║  • Group secured.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      });
  };
  