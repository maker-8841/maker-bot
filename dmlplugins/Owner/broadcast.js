const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      await ownerMiddleware(context, async () => {
          const { client, m, text, participants, pushname } = context;
          const fq = getFakeQuoted(m);
  if (!text) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • Provide a broadcast message!\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
  if (!m.isGroup) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • This command is meant for groups.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
  let getGroups = await client.groupFetchAllParticipating()
           let groups = Object.entries(getGroups)
               .slice(0)
               .map(entry => entry[1])
           let res = groups.map(v => v.id)
  await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  BROADCAST \n║  • \n║  • Sending broadcast message...\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`)
  for (let i of res) {
  let txt = `╔═✦「 Maker-Bot 」✦═╗\n   ║  BROADCAST \n║  • \n║  • Message: ${text}\n║  • \n║  • Written by: ${pushname}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
  await client.sendMessage(i, {
                   image: {
                       url: "https://qu.ax/XxQwp.jpg"
                   }, mentions: participants.map(a => a.id),
                   caption: `${txt}`
               })
           }
  await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  DONE \n║  • \n║  • Message sent across all groups.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
  })
  }
  