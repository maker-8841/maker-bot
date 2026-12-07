const axios = require("axios");
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      const { client, m, text } = context;
      const fq = getFakeQuoted(m);
      if (!text) {
          return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Cᴏᴅᴇɢᴇɴ \n║  • \n║  • Example usage:\n║  • .codegen Function to calculate triangle area|Python\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      }
      let [prompt, language] = text.split("|").map(v => v.trim());
      if (!prompt || !language) {
          return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • Invalid format!\n║  • Use the format: .codegen <prompt>|<language>\n║  • Example: .codegen Check for prime number|JavaScript\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      }
      await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
      try {
          const payload = {
              customInstructions: prompt,
              outputLang: language
          };
          const { data } = await axios.post("https://www.codeconvert.ai/api/generate-code", payload);
          if (!data || typeof data !== "string") {
              return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • Failed to retrieve code from API.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
          await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
          m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Cᴏᴅᴇɢᴇɴ (${language}) \n║  • \n   ` + "```" + language.toLowerCase() + "\n   " + data.trim() + "\n   ```" + `\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      } catch (error) {
          await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
          console.error(error);
          m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • An error occurred while processing your request.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      }
  };