const fetch = require('node-fetch');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
    const NEXRAY = 'https://api.nexray.web.id/downloader/facebook?url=';
    module.exports = async (context) => {
        const { client, m, text, prefix } = context;
        const fq = getFakeQuoted(m);
        if (!text) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Example: ${prefix}fbdl https://fb.watch/xxxxx\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
        if (!text.includes('facebook.com') && !text.includes('fb.watch')) return m.reply('╔═✦「 Maker-Bot 」✦═╗\n║  • That\'s not a Facebook link.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
        try {
            const r = await fetch(NEXRAY + encodeURIComponent(text.trim()), { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 20000 });
            const d = await r.json();
            if (!d.status || !d.result) throw new Error('API failed');
            const { title, video_hd, video_sd } = d.result;
            const videoUrl = video_hd || video_sd;
            if (!videoUrl) throw new Error('No video URL found');
            const dlRes = await fetch(videoUrl, { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 40000 });
            if (!dlRes.ok) throw new Error('Download failed: ' + dlRes.status);
            const buf = Buffer.from(await dlRes.arrayBuffer());
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
            await client.sendMessage(m.chat, {
                video: buf, mimetype: 'video/mp4',
                caption: `╔═✦「 Maker-Bot 」✦═╗\n   ║  Facebook DL \n║  • ${title || 'Facebook Video'}\n║  • Quality: ${video_hd ? 'HD' : 'SD'}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
            }, { quoted: fq });
        } catch (e) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
            m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Failed: ${e.message}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
        }
    };
    