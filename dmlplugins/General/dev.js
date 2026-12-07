const { botname } = require('../../Env/settings');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
    name: 'dev',
    aliases: ['developer', 'contact', 'owner', 'creator', 'devcontact'],
    description: 'Sends the developer contact as a vCard',
    run: async (context) => {
      const { client, m } = context;
      const fq = getFakeQuoted(m);
      const bName = botname || 'Maker-Bot';
      try {
        const devContact = {
          phoneNumber: '255622220680',
          fullName: 'dml_tech | Dml Dev',
          org: 'Maker-Bot Bot'
        };
        const vcard = `BEGIN:VCARD\n   VERSION:3.0\n   FN:${devContact.fullName}\n   ORG:${devContact.org};\n   TEL;type=CELL;type=VOICE;waid=${devContact.phoneNumber}:+${devContact.phoneNumber}\n   END:VCARD`;
        await client.sendMessage(m.chat, {
          text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  Cᴏɴᴛᴀᴄᴛ Cᴀʀᴅ \n║  • \n║  • Developer: ${devContact.fullName}\n║  • Don't spam the dev or you'll\n║  • regret your existence.\n║  • Contact card sent below.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
        }, { quoted: fq });
        await client.sendMessage(m.chat, {
          contacts: {
            displayName: devContact.fullName,
            contacts: [{ vcard }]
          }
        }, { quoted: fq });
      } catch (error) {
        await client.sendMessage(m.chat, {
          text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  Fᴀɪʟᴇᴅ \n║  • \n║  • Couldn't send contact card.\n║  • Error: ${error.message}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
        }, { quoted: fq });
      }
    }
  };
  