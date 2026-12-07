const fetch = require('node-fetch');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
    const NEXRAY_MP4 = 'https://api.nexray.web.id/downloader/ytmp4?url=';
    function extractYtId(url) {
        const m = url.match(new RegExp('(?:youtu\\.be/|youtube\\.com/(?:watch\\?v=|shorts/|embed/|v/))([A-Za-z0-9_-]{11})'));
        return m ? m[1] : null;
    }
    function fmtDuration(secs) {
        const s = parseInt(secs) || 0;
        return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
    }
    module.exports = async (context) => {
        const { client, m, text, prefix, args } = context;
        const fq = getFakeQuoted(m);
        if (!text) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Example: ${prefix}ytmp4 https://youtu.be/xxxx [720/1080]\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
        const parts = text.trim().split(/\s+/);
        const urlPart = parts[0];
        const quality = parts[1] && /^(360|480|720|1080)$/.test(parts[1]) ? parts[1] : '720';
        const id = extractYtId(urlPart);
        if (!id) return m.reply('╔═✦「 Maker-Bot 」✦═╗\n║  • Invalid YouTube link.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
        await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Processing ${quality}p... This may take up to 60s.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
        try {
            const fullUrl = `https://youtube.com/watch?v=${id}`;
            const apiUrl = NEXRAY_MP4 + encodeURIComponent(fullUrl) + `&resolusi=${quality}`;
            const r = await fetch(apiUrl, { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 90000 });
            const d = await r.json();
            if (!d.status || !d.result?.url) throw new Error('API failed or no video URL');
            const { title, thumbnail, duration, url: videoUrl } = d.result;
            await client.sendMessage(m.chat, {
                video: { url: videoUrl },
                mimetype: 'video/mp4',
                caption: `╔═✦「 Maker-Bot 」✦═╗\n   ║  YouTube MP4 \n║  • 🎬 ${title || 'Unknown'}\n║  • ⏱ ${fmtDuration(duration)}\n║  • 📺 Quality: ${quality}p\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
            }, { quoted: fq });
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
        } catch (e) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
            m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Failed: ${e.message}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
        }
    };
    