const axios = require('axios');
    const { getFakeQuoted } = require('../../lib/fakeQuoted');
    const GCSE_KEY = 'AIzaSyDMbI3nvmQUrfjoCJYLS69Lej1hSXQjnWI';
    const GCSE_CX  = 'baf9bdb0c631236e5';
    module.exports = {
        name: 'image',
        aliases: ['img', 'pic', 'searchimage'],
        description: 'Search and send images',
        run: async (context) => {
            const { client, m, prefix } = context;
            const fq = getFakeQuoted(m);
            const query = m.body.replace(new RegExp(`^${prefix}(image|img|pic|searchimage)\\s*`, 'i'), '').trim();
            if (!query) {
                return client.sendMessage(m.chat, {
                    text: `╔═✦「 Maker-Bot 」✦═╗\n║  • Give me something to search, genius.\n║  • Example: ${prefix}img cats\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
                }, { quoted: fq });
            }
            try {
                await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
                const { data } = await axios.get('https://www.googleapis.com/customsearch/v1', {
                    params: { q: query, key: GCSE_KEY, cx: GCSE_CX, searchType: 'image', num: 5, safe: 'off' },
                    timeout: 15000
                });
                if (!data.items || data.items.length === 0) {
                    await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
                    return client.sendMessage(m.chat, {
                        text: `╔═✦「 Maker-Bot 」✦═╗\n║  • No images found for "${query}".\n║  • Your search is terrible.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
                    }, { quoted: fq });
                }
                await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
                for (let i = 0; i < data.items.length; i++) {
                    const item = data.items[i];
                    try {
                        await client.sendMessage(m.chat, {
                            image: { url: item.link },
                            caption: `╔═✦「 Maker-Bot 」✦═╗\n   ║  IMAGE ${i + 1}/${data.items.length} \n║  • \n║  • ${(item.title || query).slice(0, 80)}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
                        }, { quoted: fq });
                        if (i < data.items.length - 1) await new Promise(r => setTimeout(r, 1200));
                    } catch (imgErr) {
                        console.warn(`Image ${i + 1} skipped: ${imgErr.message}`);
                    }
                }
            } catch (error) {
                console.error('Image search error:', error.message);
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
                await client.sendMessage(m.chat, {
                    text: `╔═✦「 Maker-Bot 」✦═╗\n║  • Image search failed. Try again later.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
                }, { quoted: fq });
            }
        }
    };
    