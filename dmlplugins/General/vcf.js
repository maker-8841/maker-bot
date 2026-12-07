const fs = require('fs');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      const { client, m, participants } = context;
      const fq = getFakeQuoted(m);
      if (!m.isGroup) {
          return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • Command meant for groups.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      }
      try {
          const gcdata = await client.groupMetadata(m.chat);
          const vcard = gcdata.participants
              .map((a, i) => {
                  const number = a.id.split('@')[0];
                  return `BEGIN:VCARD\n   VERSION:3.0\n   FN:[${i}] +${number}\n   TEL;type=CELL;type=VOICE;waid=${number}:+${number}\n   END:VCARD`;
              })
              .join('\n   ');
          const cont = './contacts.vcf';
          await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  VCF \n║  • \n║  • A moment, Maker-Bot is compiling\n║  • ${gcdata.participants.length} contacts into a VCF...\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          await fs.promises.writeFile(cont, vcard);
          await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  VCF \n║  • \n║  • Import this VCF in a separate\n║  • email account to avoid messing\n║  • with your contacts...\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          await client.sendMessage(
              m.chat,
              {
                  document: fs.readFileSync(cont),
                  mimetype: 'text/vcard',
                  fileName: 'Group contacts.vcf',
                  caption: `╔═✦「 Maker-Bot 」✦═╗\n   ║  VCF \n║  • \n║  • VCF for ${gcdata.subject}\n║  • ${gcdata.participants.length} contacts\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
              },
              { ephemeralExpiration: 86400, quoted: fq }
          );
          await fs.promises.unlink(cont);
      } catch (error) {
          console.error(`VCF error: ${error.message}`);
          await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • Failed to generate VCF.\n║  • Try again later.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      }
  };
  