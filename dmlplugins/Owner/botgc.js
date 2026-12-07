const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
    await ownerMiddleware(context, async () => {
      const { client, m, text, Owner } = context;
      const fq = getFakeQuoted(m);
    try {
        let getGroupzs = await client.groupFetchAllParticipating();
        let groupzs = Object.entries(getGroupzs)
            .slice(0)
            .map((entry) => entry[1]);
        let anaa = groupzs.map((v) => v.id);
        let jackhuh = `╔═✦「 Maker-Bot 」✦═╗\n   ║  BOT GROUPS \n║  • \n   `
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
        const promises = anaa.map((i) => {
          return new Promise((resolve) => {
            client.groupMetadata(i).then((metadat) => {
              setTimeout(() => {
                jackhuh += `├ Subject: ${metadat.subject}\n   `
                jackhuh += `├ Members: ${metadat.participants.length}\n   `
                jackhuh += `├ Jid: ${i}\n║  • \n   `
                resolve()
              }, 500);
            })
          })
        })
        await Promise.all(promises)
        jackhuh += `╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
        await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
        m.reply(jackhuh);
    } catch (e) {
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
      m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • Error occured while accessing\n║  • bot groups.\n║  • ${e}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`)
    }
    });
  }
  