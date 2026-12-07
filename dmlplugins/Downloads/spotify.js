const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
    name: 'spotify',
    aliases: ['spotifydl', 'spoti', 'spt'],
    description: 'Downloads songs from Spotify',
    run: async (context) => {
      const { client, m } = context;
      const fq = getFakeQuoted(m);
      try {
        const query = m.text.trim();
        if (!query) return m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Give me a song name, you tone-deaf cretin.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
        if (query.length > 100) return m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Song title longer than my patience. 100 chars MAX!\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
        const response = await fetch(`https://api.ootaizumi.web.id/downloader/spotifyplay?query=${encodeURIComponent(query)}`);
        const data = await response.json();
        if (!data.status || !data.result?.download) {
          await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
          return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • No song found for "${query}".\n║  • Your music taste is as bad as your search skills.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
        }
        const song = data.result;
        const audioUrl = song.download;
        const filename = song.title || "Unknown Song";
        const artist = song.artists || "Unknown Artist";
        await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
        await client.sendMessage(m.chat, {
          audio: { url: audioUrl },
          mimetype: "audio/mpeg",
          fileName: `${filename}.mp3`,
          contextInfo: {
            externalAdReply: {
              title: filename.substring(0, 30),
              body: artist.substring(0, 30),
              thumbnailUrl: song.image || "",
              sourceUrl: song.external_url || "",
              mediaType: 1,
              renderLargerThumbnail: true,
            },
          },
        }, { quoted: fq });
        await client.sendMessage(m.chat, {
          document: { url: audioUrl },
          mimetype: "audio/mpeg",
          fileName: `${filename.replace(/[<>:"/\\|?*]/g, '_')}.mp3`,
          caption: `╔═✦「 Maker-Bot 」✦═╗\n   ║  SPOTIFY \n║  • \n║  • ${filename} - ${artist}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
        }, { quoted: fq });
      } catch (error) {
        console.error('Spotify error:', error);
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
        await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  SPOTIFY ERROR \n║  • \n║  • Download failed. Universe rejects your music taste.\n║  • ${error.message}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      }
    }
  };
  