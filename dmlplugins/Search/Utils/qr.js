const QRCode = require('qrcode');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'qr',
      alias: ['qrcode', 'qrgen'],
      description: 'Generate a QR code from text or link',
      run: async (context) => {
          const { client, m, text, prefix } = context;
          const fq = getFakeQuoted(m);
          if (!text) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  QR CODE \n║  • \n║  • Usage: ${prefix}qr <text or link>\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          try {
              await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
              const dataUrl = await QRCode.toDataURL(text.slice(0, 2000), { scale: 8, errorCorrectionLevel: 'H' });
              const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
              const imgBuffer = Buffer.from(base64, 'base64');
              await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
              await client.sendMessage(m.chat, {
                  image: imgBuffer,
                  caption: `╔═✦「 Maker-Bot 」✦═╗\n   ║  QR CODE \n║  • Scan with any QR reader.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
              }, { quoted: fq });
          } catch {
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
              m.reply('Failed to generate QR code.');
          }
      }
  };
  