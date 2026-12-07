const fs = require('fs');
  const path = require('path');
  const { botname } = require('../../Env/settings');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
    name: 'alive',
    aliases: ['bot', 'test', 'isalive', 'status'],
    description: 'Checks if the bot is alive and running',
    run: async (context) => {
      const { client, m, prefix, pict } = context;
      const fq = getFakeQuoted(m);
      const bName = botname || 'Maker-Bot';
      try {
        const uptime = process.uptime();
        const days = Math.floor(uptime / 86400);
        const hours = Math.floor((uptime % 86400) / 3600);
        const mins = Math.floor((uptime % 3600) / 60);
        const secs = Math.floor(uptime % 60);
        const uptimeStr = `${days}d ${hours}h ${mins}m ${secs}s`;
        const caption = `╔═✦「 Maker-Bot 」✦═╗\n   ║  I'ᴍ Aʟɪᴠᴇ \n║  • \n║  • Yo ${m.pushName}, I'm up and running.\n║  • Been alive for ${uptimeStr}.\n║  • Type *${prefix}menu* if you need\n║  • help, which you probably do.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`;
        if (pict && Buffer.isBuffer(pict)) {
          await client.sendMessage(m.chat, {
            image: pict,
            caption: caption,
            mentions: [m.sender]
          }, { quoted: fq });
        } else {
          await client.sendMessage(m.chat, {
            text: caption,
            mentions: [m.sender]
          }, { quoted: fq });
        }
        const possibleAudioPaths = [
          path.join(__dirname, '..', 'dml_tech', 'test.mp3'),
          path.join(process.cwd(), 'dml_tech', 'test.mp3'),
          path.join(__dirname, 'dml_tech', 'test.mp3'),
        ];
        for (const audioPath of possibleAudioPaths) {
          try {
            if (fs.existsSync(audioPath)) {
              await client.sendMessage(m.chat, {
                audio: { url: audioPath },
                ptt: true,
                mimetype: 'audio/mpeg',
                fileName: 'dml-alive.mp3'
              }, { quoted: fq });
              break;
            }
          } catch (err) {}
        }
      } catch (error) {
        await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Cʀᴀsʜᴇᴅ \n║  • \n║  • Something broke, ${m.pushName}.\n║  • Error: ${error.message}\n║  • Try again when I feel like it.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      }
    }
  };
  