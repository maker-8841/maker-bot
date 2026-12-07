const fetch = require("node-fetch");
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
    name: 'pinterest',
    aliases: ['pin', 'pinterestimg'],
    description: 'Fetches Pinterest images for your basic needs',
    run: async (context) => {
      const { client, m } = context;
      const fq = getFakeQuoted(m);
      try {
        const query = m.text.trim();
        if (!query) return m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Give me a search term, you visually impaired fool.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
        const apiUrl = `https://mkzstyleee.vercel.app/search/pinterest?q=${encodeURIComponent(query)}&apikey=FREE-OKBCJB3N-Q9TC`;
        const res = await fetch(apiUrl);
        const data = await res.json();
        if (!data.status || !data.result || data.result.length === 0) {
          await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
          return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • No Pinterest images for "${query}".\n║  • Your search is as pointless as you are.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
        }
        const images = data.result.filter(img => img !== null).slice(0, 5);
        if (images.length === 0) {
          await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
          return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • No valid images found.\n║  • Even Pinterest rejected your taste.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
        }
        await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
        for (const [i, imageUrl] of images.entries()) {
          try {
            const response = await fetch(imageUrl);
            const arrayBuffer = await response.arrayBuffer();
            const buffer = Buffer.from(arrayBuffer);
            const caption = i === 0
              ? `╔═✦「 Maker-Bot 」✦═╗\n   ║  PINTEREST \n║  • \n║  • Query: ${query}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
              : `├ Image ${i+1} of ${images.length}`;
            await client.sendMessage(m.chat, {
              image: buffer,
              caption: caption
            }, { quoted: i === 0 ? m : null });
            await new Promise(resolve => setTimeout(resolve, 500));
          } catch (imgError) {
            console.error(`Failed to fetch image ${i}:`, imgError.message);
          }
        }
      } catch (error) {
        console.error('Pinterest error:', error);
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
        await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  PINTEREST ERROR \n║  • \n║  • Search failed. Your taste is probably trash anyway.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      }
    }
  };