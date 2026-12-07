const fs = require('fs');
  const path = require('path');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      const { client, m } = context;
      const fq = getFakeQuoted(m);
      if (!m.quoted) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • Reply to a view-once image or video.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      try {
          const quoted = m.msg?.contextInfo?.quotedMessage || m.quoted || null;
          if (!quoted) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • Could not find the quoted message.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          const viewOnce = quoted?.viewOnceMessageV2?.message || quoted?.viewOnceMessageV2Extension?.message || quoted?.viewOnceMessage || quoted;
          const imageMsg = viewOnce?.imageMessage || viewOnce?.imageMessageV2 || viewOnce?.imageMessageV1;
          const videoMsg = viewOnce?.videoMessage || viewOnce?.videoMessageV2 || viewOnce?.videoMessageV1;
          if (!imageMsg && !videoMsg) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • This message does not contain\n║  • view-once media.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          const mediaMessage = imageMsg || videoMsg;
          const returnedPath = await client.downloadAndSaveMediaMessage(mediaMessage);
          if (!returnedPath || !fs.existsSync(returnedPath)) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • Failed to download media.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          const buffer = fs.readFileSync(returnedPath);
          const chatId = m.chat || client.user?.id;
          const caption = `╔═✦「 Maker-Bot 」✦═╗\n   ║  VIEW ONCE \n║  • \n║  • Here's your media, perv.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`;
          if (imageMsg) {
              await client.sendMessage(chatId, { image: buffer, caption }, { quoted: fq });
          } else {
              await client.sendMessage(chatId, { video: buffer, caption }, { quoted: fq });
          }
          try {
              fs.unlinkSync(returnedPath);
          } catch (e) {}
      } catch (error) {
          console.error('VVX Error:', error);
          m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • Failed to retrieve view-once media.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      }
  };
  