const fetch = require('node-fetch');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
    const NEXRAY = 'https://api.nexray.web.id/downloader/soundcloud?url=';
    module.exports = {
        name: 'soundcloud',
        alias: ['scloud', 'scdl'],
        run: async (context) => {
            const { client, m, text, prefix } = context;
            const fq = getFakeQuoted(m);
            if (!text) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Example: ${prefix}soundcloud https://soundcloud.com/user/track\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
            if (!text.includes('soundcloud.com')) return m.reply('╔═✦「 Maker-Bot 」✦═╗\n║  • That\'s not a SoundCloud link.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
            try {
                const r = await fetch(NEXRAY + encodeURIComponent(text.trim()), { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 25000 });
                const d = await r.json();
                if (!d.status || !d.result) throw new Error('SoundCloud API failed');
                const { title, thumbnail, audio } = d.result;
                const audioUrl = audio || d.result.url || d.result.download;
                if (!audioUrl) throw new Error('No audio URL returned');
                if (thumbnail) {
                    await client.sendMessage(m.chat, { image: { url: thumbnail }, caption: `🎵 ${title || 'SoundCloud Track'}` }, { quoted: fq });
                }
                const dlRes = await fetch(audioUrl, { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 35000 });
                const buf = Buffer.from(await dlRes.arrayBuffer());
                await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
                await client.sendMessage(m.chat, {
                    audio: buf, mimetype: 'audio/mpeg', ptt: false,
                    fileName: `${title || 'soundcloud-track'}.mp3`
                }, { quoted: fq });
            } catch (e) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
                m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Failed: ${e.message}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
            }
        }
    };
    