const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
    name: 'sticker',
    aliases: ['s', 'stick'],
    description: 'Fetches GIF stickers from Tenor with your search term',
    run: async (context) => {
      const { client, m, text, botname } = context;
      const fq = getFakeQuoted(m);
      const axios = require('axios');
      const { Sticker, StickerTypes } = require('wa-sticker-formatter');
      if (!botname) {
        console.error(`Botname not set, you useless fuck.`);
        return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   Bot’s toast, no botname found! Yell at the dev, you legend.\n   Check htpps://github.com/MLILA17/Maker-Bot\n   ╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot`);
      }
      try {
        // Validate m.sender
        if (!m.sender || typeof m.sender !== 'string' || !m.sender.includes('@s.whatsapp.net')) {
          console.error(`Invalid m.sender: ${JSON.stringify(m.sender)}`);
          return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   Can’t read your number, you beast! Try again.\n   Check htpps://github.com/MLILA17/Maker-Bot\n   ╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot`);
        }
        const userNumber = m.sender.split('@')[0];
        // Check for search term
        if (!text) {
          return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   Gimme a search term, @${userNumber}! Don’t choke, you legend. 🖼️\n   ╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot`, { mentions: [m.sender] });
        }
        // Notify in groups
        if (m.isGroup) {
          await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   Spamming groups? I got you in DMs, @${userNumber}! 📥🔥\n   ╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot`, { mentions: [m.sender] });
        }
        const tenorApiKey = 'AIzaSyCyouca1_KKy4W_MG1xsPzuku5oa8W358c';
        // Fetch GIFs
        const gifResponse = await axios.get(
          `https://tenor.googleapis.com/v2/search?q=${encodeURIComponent(text)}&key=${tenorApiKey}&client_key=my_project&limit=8&media_filter=gif`
        );
        const results = gifResponse.data.results;
        if (!results || results.length === 0) {
          return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   No stickers found for "${text}", @${userNumber}! Try something else, you slacker. 😈\n   ╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot`, { mentions: [m.sender] });
        }
        // Send up to 8 stickers
        for (let i = 0; i < Math.min(8, results.length); i++) {
          const gifUrl = results[i].media_formats.gif.url;
          const stickerMess = new Sticker(gifUrl, {
            pack: botname,
            author: '𝐱𝐡_𝐜𝐥𝐢𝐧𝐭𝐨𝐧',
            type: StickerTypes.FULL,
            categories: ['🤩', '🎉'],
            id: `12345-${i}`,
            quality: 60,
            background: 'transparent'
          });
          const stickerBuffer = await stickerMess.toBuffer();
          await client.sendMessage(m.sender, { sticker: stickerBuffer }, { quoted: fq });
        }
      } catch (error) {
        console.error(`Sticker command fucked up: ${error.stack}`);
        await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   Sticker fetch failed, @${userNumber}! Something’s busted, try again. 😈\n   Check htpps://github.com/MLILA17/Maker-Bot\n   ╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot`, { mentions: [m.sender] });
      }
    }
  };