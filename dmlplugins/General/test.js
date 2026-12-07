const fs = require('fs');
  const path = require('path');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
    name: 'test',
    aliases: ['tst', 'testcmd'],
    description: 'Sends a test voice note to check if you\'re worthy',
    run: async (context) => {
      const { client, m, botname, text } = context;
      const fq = getFakeQuoted(m);
      if (text) {
        return client.sendMessage(m.chat, { text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • Yo, ${m.pushName}, what's this extra\n║  • garbage? Just say .test, you clown.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot` }, { quoted: fq });
      }
      try {
        const possibleAudioPaths = [
          path.join(__dirname, 'dml_tech', 'test.mp3'),
          path.join(process.cwd(), 'dml_tech', 'test.mp3'),
          path.join(__dirname, '..', 'dml_tech', 'test.mp3'),
        ];
        let audioPath = null;
        for (const possiblePath of possibleAudioPaths) {
          if (fs.existsSync(possiblePath)) {
            audioPath = possiblePath;
            break;
          }
        }
        if (audioPath) {
          console.log(`✅ Found audio file at: ${audioPath}`);
          await client.sendMessage(m.chat, {
            audio: { url: audioPath },
            ptt: true,
            mimetype: 'audio/mpeg',
            fileName: 'test.mp3'
          }, { quoted: fq });
        } else {
          console.error('❌ Audio file not found at any of the following paths:', possibleAudioPaths);
          await client.sendMessage(m.chat, {
            text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  Fᴀɪʟᴇᴅ \n║  • \n║  • Shit, couldn't find test.mp3 in\n║  • dml_tech/. Fix your files, you slacker.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
          }, { quoted: fq });
        }
      } catch (error) {
        console.error('Error in test command:', error);
        await client.sendMessage(m.chat, {
          text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • Yo, something fucked up the test\n║  • audio. Try again later, dumbass.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
        }, { quoted: fq });
      }
    }
  };
  