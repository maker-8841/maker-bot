const { generateWAMessageFromContent, proto } = require('@whiskeysockets/baileys');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'base64',
      aliases: ['tobase64', 'b64encode', 'encode64'],
      description: 'Encodes text to Base64. Reply to text or provide it after the command.',
      run: async (context) => {
          const { client, m, text } = context;
          const fq = getFakeQuoted(m);
          let input = (text || '').trim();
          if (!input && m.quoted) {
              input = (
                  m.quoted.text || m.quoted.body ||
                  m.quoted.message?.conversation ||
                  m.quoted.message?.extendedTextMessage?.text || ''
              ).trim();
          }
          if (!input) {
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
              return m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  Bᴀsᴇ64 Eɴᴄᴏᴅᴇ \n║  • \n║  • You gave me nothing. Brilliant.\n║  • Usage: .base64 Hello World\n║  •        .tobase64 [reply to text]\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
          }
          const encoded = Buffer.from(input, 'utf8').toString('base64');
          await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
          const resultText = `╔═✦「 Maker-Bot 」✦═╗\n   ║  Bᴀsᴇ64 Eɴᴄᴏᴅᴇ \n║  • \n║  • 📥 Input:\n║  • ${input.slice(0, 80)}${input.length > 80 ? '...' : ''}\n║  • \n║  • 📤 Encoded:\n║  • \n   ${encoded}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`;
          try {
              const msg = await generateWAMessageFromContent(m.chat, proto.Message.fromObject({
                  interactiveMessage: {
                      body: { text: resultText },
                      footer: { text: '' },
                      nativeFlowMessage: {
                          buttons: [{
                              name: 'cta_copy',
                              buttonParamsJson: JSON.stringify({ display_text: '📋 Copy Encoded', copy_code: encoded })
                          }],
                          messageParamsJson: ''
                      }
                  }
              }), { quoted: fq, userJid: client.user.id });
              await client.relayMessage(m.chat, msg.message, { messageId: msg.key.id });
          } catch {
              await m.reply(resultText);
          }
      }
  };
  