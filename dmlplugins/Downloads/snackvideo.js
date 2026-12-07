const fetch = require('node-fetch');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
    const NEXRAY = 'https://api.nexray.web.id/downloader/snackvideo?url=';
    module.exports = async (context) => {
        const { client, m, text, prefix } = context;
        const fq = getFakeQuoted(m);
        if (!text) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Example: ${prefix}snackvideo https://sck.io/xxxxx\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
        if (!text.includes('sck.io') && !text.includes('snackvideo.com')) return m.reply('╔═✦「 Maker-Bot 」✦═╗\n║  • That\'s not a SnackVideo link.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
        try {
            const r = await fetch(NEXRAY + encodeURIComponent(text.trim()), { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 20000 });
            const d = await r.json();
            if (!d.status || !d.result) throw new Error('SnackVideo API failed');
            const res = d.result;
            const videoUrl = res.url || res.video || res.download;
            if (!videoUrl) throw new Error('No download URL found');
            const dlRes = await fetch(videoUrl, { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 35000 });
            const buf = Buffer.from(await dlRes.arrayBuffer());
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
            await client.sendMessage(m.chat, {
                video: buf, mimetype: 'video/mp4',
                caption: `╔═✦「 Maker-Bot 」✦═╗\n   ║  SnackVideo DL \n║  • 🎬 ${res.title || 'SnackVideo'}\n║  • 👤 ${res.author || res.username || 'N/A'}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
            }, { quoted: fq });
        } catch (e) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
            m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Failed: ${e.message}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
        }
    };
    