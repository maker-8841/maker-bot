module.exports = async (context) => {
          const { client, m, text } = context;
          const fq = getFakeQuoted(m);
  const axios = require("axios");
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
    const link = "https://api.jikan.moe/v4/random/anime";
    try {
      const response = await axios.get(link);
      const data = response.data.data;
      const title = data.title;
      const synopsis = data.synopsis;
      const imageUrl = data.images.jpg.image_url;
      const episodes = data.episodes;
      const status = data.status;
      const message = `╔═✦「 Maker-Bot 」✦═╗
  ║  Rᴀɴᴅᴏᴍ Aɴɪᴍᴇ 
║  •   ├ Title: ${title}
║  • Episodes: ${episodes}
║  • Status: ${status}
║  • Synopsis: ${synopsis}
║  • URL: ${data.url}
  ╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot`;
      await client.sendMessage(m.chat, { image: { url: imageUrl }, caption: message }, { quoted: fq });
    } catch (error) {
     m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • An error occurred fetching anime.\n║  • Try again, weeb.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
    }
  }
  