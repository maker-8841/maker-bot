const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
  const { client, m, text, botname } = context;
  const fq = getFakeQuoted(m);
  try {
  let cap = `╔═✦「 Maker-Bot 」✦═╗\n   ║  SCREENSHOT \n║  • \n║  • Screenshot by ${botname}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
  if (!text) return m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Provide a website link to screenshot, moron.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot")
  const image = `https://image.thum.io/get/fullpage/${text}`
  await client.sendMessage(m.chat, { image: { url: image }, caption: cap}, { quoted: fq });
  } catch (error) {
  m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Screenshot failed. Probably your garbage link.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot")
  }
  }
  