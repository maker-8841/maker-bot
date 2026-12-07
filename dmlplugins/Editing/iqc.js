const axios = require('axios');
  const fs = require('fs').promises;
  const path = require('path');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'iqc',
      aliases: ['iphonechat', 'fakechat', 'chatmock'],
      description: 'Generates a fake iPhone chat screenshot',
      run: async (context) => {
          const { client, m, prefix } = context;
          const fq = getFakeQuoted(m);
          let text = m.body.replace(new RegExp(`^${prefix}(iqc|iphonechat|fakechat|chatmock)\\s*`, 'i'), '').trim();
          if (!text) {
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
              return m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  IQC \n║  • \n║  • What am i, a mind reader?\n║  • @' + m.sender.split('@')[0] + '! you forgot the text, genius.\n║  • Example: ' + prefix + 'iqc Hello Clinton\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot', { mentions: [m.sender] });
          }
          try {
              await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
              const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              const apiUrl = `https://api.deline.web.id/maker/iqc?text=${encodeURIComponent(text)}&chatTime=${encodeURIComponent(currentTime)}&statusBarTime=${encodeURIComponent(currentTime)}`;
              const imageResponse = await axios.get(apiUrl, {
                  responseType: 'arraybuffer',
                  headers: {
                      'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
                      'Accept': 'image/webp,image/png,image/*,*/*',
                      'Referer': 'https://api.deline.web.id/'
                  }
              });
              if (!imageResponse.data || imageResponse.data.length < 1000) {
                  throw new Error('API returned empty image');
              }
              await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
              await client.sendMessage(m.chat, {
                  image: imageResponse.data,
                  caption: `╔═✦「 Maker-Bot 」✦═╗\n   ║  IPHONE CHAT \n║  • \n║  • There's your fake chat screenshot.\n║  • Now you can pretend someone actually\n║  • talks to you.\n║  • \n║  • Text: "${text}"\n║  • Time: ${currentTime}\n║  • \n║  • _Don't use this to catfish people,\n║  • you weirdo._\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
              }, { quoted: fq });
          } catch (error) {
              console.error('IQC command error:', error);
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
              let errorMessage = 'your fake chat failed. shocking.';
              if (error.message.includes('status')) {
                  errorMessage = 'API died from cringe. Try again when your text is less stupid.';
              } else if (error.message.includes('Network')) {
                  errorMessage = 'Your internet is as weak as your personality.';
              } else if (error.message.includes('empty')) {
                  errorMessage = 'API returned empty image. Your text was too cringe even for the API.';
              } else {
                  errorMessage = 'Failed to process. Try again later.';
              }
              await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  FAILED \n║  • \n║  • iPhone chat generation failed.\n║  • ${errorMessage}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
      }
  };