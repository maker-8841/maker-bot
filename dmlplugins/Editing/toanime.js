const axios = require('axios');
  const FormData = require('form-data');
  const fs = require('fs');
  const path = require('path');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  async function uploadImage(buffer) {
      const tempFilePath = path.join(__dirname, `temp_${Date.now()}.jpg`);
      fs.writeFileSync(tempFilePath, buffer);
      const form = new FormData();
      form.append('files[]', fs.createReadStream(tempFilePath));
      try {
          const response = await axios.post('https://qu.ax/upload.php', form, {
              headers: form.getHeaders(),
          });
          const link = response.data.files[0].url;
          if (!link) throw new Error('No URL returned');
          if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
          return { url: link };
      } catch (error) {
          if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
          throw error;
      }
  }
  module.exports = {
      name: 'toanime',
      aliases: ['anime', 'toon', 'cartoon'],
      description: 'Convert a replied image to anime style',
      run: async (context) => {
          const { client, m } = context;
          const fq = getFakeQuoted(m);
          const quoted = m.message?.imageMessage ? m : m.quoted ? m.quoted : null;
          if (!quoted) {
              return m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  TO ANIME \n║  • \n║  • Send or reply to an image!\n║  • Example: Send image → .toanime\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
          }
          let quotedMime = '';
          if (quoted.mtype === 'imageMessage' && quoted.msg?.mimetype) {
              quotedMime = quoted.msg.mimetype;
          } else if (quoted.mimetype) {
              quotedMime = quoted.mimetype;
          } else if (quoted.msg?.mimetype) {
              quotedMime = quoted.msg.mimetype;
          }
          if (!quotedMime || !quotedMime.startsWith('image/')) {
              return m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  TO ANIME \n║  • \n║  • The replied message is *not an image*!\n║  • Please send or reply to a *photo*.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
          }
          await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
          try {
              const media = await quoted.download();
              if (!media || media.length === 0) throw new Error('Failed to download');
              if (media.length > 10 * 1024 * 1024) {
                  return m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  TO ANIME \n║  • \n║  • Image too large! Max 10MB.\n║  • Compress it, you hoarder.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
              }
              const { url: imageUrl } = await uploadImage(media);
              const apiResponse = await axios.get('https://fgsi.koyeb.app/api/ai/image/toAnime', {
                  params: {
                      apikey: 'fgsiapi-2dcdfa06-6d',
                      url: imageUrl
                  },
                  responseType: 'arraybuffer',
                  timeout: 90000
              });
              const animeBuffer = Buffer.from(apiResponse.data);
              await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
              await client.sendMessage(m.chat, {
                  image: animeBuffer,
                  caption: `╔═✦「 Maker-Bot 」✦═╗\n   ║  ANIME TRANSFORMATION \n║  • \n║  • ANIME TRANSFORMATION COMPLETE!\n║  • Look at this weeb result.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`,
                  mentions: [m.sender]
              }, { quoted: fq });
          } catch (err) {
              console.error('ToAnime Error:', err.message);
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
              const errorMsg = err.response
                  ? `API Error: ${err.response.status}`
                  : err.message.includes('timeout') ? 'API timed out.' : 'Failed. Try again later.';
              await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • ${errorMsg}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
      }
  };