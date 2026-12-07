const fetch = require('node-fetch');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
    const NEXRAY = 'https://api.nexray.web.id/downloader/bilibili?url=';
    module.exports = async (context) => {
        const { client, m, text, prefix } = context;
        const fq = getFakeQuoted(m);
        if (!text) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Example: ${prefix}bilibili https://www.bilibili.com/video/BVxxxxxx\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
        if (!text.includes('bilibili.com') && !text.includes('b23.tv')) return m.reply('╔═✦「 Maker-Bot 」✦═╗\n║  • That\'s not a Bilibili link.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
        try {
            const r = await fetch(NEXRAY + encodeURIComponent(text.trim()), { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 25000 });
            const d = await r.json();
            if (!d.status || !d.result) throw new Error('Bilibili API failed');
            const res = d.result;
            const videoUrl = res.url || res.video || res.download;
            if (!videoUrl) throw new Error('No download URL found');
            await client.sendMessage(m.chat, {
                video: { url: videoUrl },
                mimetype: 'video/mp4',
                caption: `╔═✦「 Maker-Bot 」✦═╗\n   ║  Bilibili DL \n║  • 🎬 ${res.title || 'Bilibili Video'}\n║  • 👤 ${res.author || res.owner || 'N/A'}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
            }, { quoted: fq });
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
        } catch (e) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
            m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Failed: ${e.message}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
        }
    };
    