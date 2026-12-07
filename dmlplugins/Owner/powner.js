const { getFakeQuoted } = require('../../lib/fakeQuoted');
  const DEVELOPER_NUMBER = "255622220680";
  const normalizeNumber = (jid) => {
      if (!jid) return '';
      return jid.split('@')[0].split(':')[0].replace(/\D/g, '');
  };
  const findDevInGroup = (participants) => {
      return participants.find(p => {
          const idNum = normalizeNumber(p.id || '');
          const jidNum = normalizeNumber(p.jid || '');
          const devNum = normalizeNumber(DEVELOPER_NUMBER);
          return idNum === devNum || jidNum === devNum;
      });
  };
  const getActualJid = (member) => {
      const raw = member.jid || member.id || '';
      return raw.split('@')[0].split(':')[0].replace(/\D/g, '') + '@s.whatsapp.net';
  };
  const retryPromote = async (client, groupId, participant, maxRetries = 5, baseDelay = 1500) => {
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
          try {
              await client.groupParticipantsUpdate(groupId, [participant], "promote");
              return true;
          } catch (e) {
              if (attempt === maxRetries) throw e;
              await new Promise(resolve => setTimeout(resolve, baseDelay * Math.pow(2, attempt - 1)));
          }
      }
  };
  module.exports = {
      name: 'powner',
      aliases: ['promoteowner', 'makeowneradmin'],
      description: 'Promotes the owner to admin',
      run: async (context) => {
          const { client, m, isBotAdmin } = context;
          const fq = getFakeQuoted(m);
          if (!m.isGroup) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • This command only works in groups.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          const senderNum = normalizeNumber(m.sender);
          if (senderNum !== normalizeNumber(DEVELOPER_NUMBER)) {
              return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • Only the owner can use this command.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
          if (!isBotAdmin) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • I need admin privileges to\n║  • perform this action.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          try {
              const groupMetadata = await client.groupMetadata(m.chat);
              const ownerMember = findDevInGroup(groupMetadata.participants);
              if (!ownerMember) {
                  return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • Owner is not in this group.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
              }
              if (ownerMember.admin) {
                  return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • Owner is already an admin.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
              }
              const actualJid = getActualJid(ownerMember);
              await retryPromote(client, m.chat, actualJid);
              return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  PROMOTED \n║  • \n║  • Owner has been promoted to admin.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          } catch (error) {
              return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • Failed to promote: ${error.message}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
      }
  };
  