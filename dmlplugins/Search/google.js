const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
    const { client, m, text } = context;
    const fq = getFakeQuoted(m);
    const axios = require("axios");
    if (!text) {
      m.reply(
        "╔═✦「 Maker-Bot 」✦═╗\n   " +
        "├ ERROR\n   " +
        "╔═✦「 Maker-Bot 」✦═╗\n   " +
        "│ 🚫 Please provide a search term!\n   " +
        "├ Example: .google What is treason\n   " +
        "╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot"
      );
      return;
    }
    try {
      let { data } = await axios.get(
        `https://www.googleapis.com/customsearch/v1?q=${text}&key=AIzaSyDMbI3nvmQUrfjoCJYLS69Lej1hSXQjnWI&cx=baf9bdb0c631236e5`
      );
      if (data.items.length == 0) {
        m.reply(
          "╔═✦「 Maker-Bot 」✦═╗\n   " +
          "├ ERROR\n   " +
          "╔═✦「 Maker-Bot 」✦═╗\n   " +
          "│ ❌ Unable to find any results\n   " +
          "╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot"
        );
        return;
      }
      let tex = "";
      tex += "╔═✦「 Maker-Bot 」✦═╗\n   ";
      tex += "├ GOOGLE SEARCH\n   ";
      tex += "╔═✦「 Maker-Bot 」✦═╗\n   ";
      tex += "│ 🔍 Search Term: " + text + "\n   ";
      tex += "╔═✦「 Maker-Bot 」✦═╗\n   ";
      for (let i = 0; i < data.items.length; i++) {
        tex += "├ Result " + (i + 1) + "\n   ";
        tex += "│ 🪧 Title: " + data.items[i].title + "\n   ";
        tex += "│ 📝 Description: " + data.items[i].snippet + "\n   ";
        tex += "│ 🌐 Link: " + data.items[i].link + "\n   ";
        tex += "╔═✦「 Maker-Bot 」✦═╗\n   ";
      }
      m.reply(tex);
    } catch (e) {
      m.reply(
        "╔═✦「 Maker-Bot 」✦═╗\n   " +
        "├ ERROR\n   " +
        "╔═✦「 Maker-Bot 」✦═╗\n   " +
        "│ ❌ An error occurred: " + e.message + "\n   " +
        "╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot"
      );
    }
  };