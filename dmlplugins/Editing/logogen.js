const axios = require('axios');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
    const { client, m, text } = context;
    const fq = getFakeQuoted(m);
    if (!text) {
      return m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  LOGO GEN \n║  • \n║  • Enter title, idea, and slogan.\n║  • Format: _logogen Title|Idea|Slogan_\n║  • \n║  • Example: _logogen DmlTech|AI-Powered\n║  • Services|Innovation Meets Simplicity_\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
    }
    const [title, idea, slogan] = text.split("|");
    if (!title || !idea || !slogan) {
      return m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  LOGO GEN \n║  • \n║  • Incorrect format, are you illiterate?\n║  • Use: _logogen Title|Idea|Slogan_\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
    }
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
    try {
      const payload = {
        ai_icon: [333276, 333279],
        height: 300,
        idea,
        industry_index: "N",
        industry_index_id: "",
        pagesize: 4,
        session_id: "",
        slogan,
        title,
        whiteEdge: 80,
        width: 400,
      };
      const { data } = await axios.post("https://www.sologo.ai/v1/api/logo/logo_generate", payload);
      if (!data.data.logoList || data.data.logoList.length === 0) {
        return m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  FAILED \n║  • \n║  • Failed to generate logo.\n║  • Try again, loser.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
      }
      for (const logo of data.data.logoList) {
        await client.sendMessage(m.chat, {
          image: { url: logo.logo_thumb },
          caption: `╔═✦「 Maker-Bot 」✦═╗\n   ║  LOGO \n║  • \n║  • Generated Logo for "${title}"\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
        }, { quoted: fq });
      }
    } catch (err) {
      console.error("Logo generation error:", err);
      await m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • An error occurred while creating\n║  • the logo. Pathetic.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
    }
  };