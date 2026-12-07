const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
    const { client, m, text } = context;
    const fq = getFakeQuoted(m);
    if (!text) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Where's the link, you forgetful moron?\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`)
    if (!text.includes('github.com')) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Is that even a GitHub repo link?! Think again.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`)
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
    try {
        let regex1 = /(?:https|git)(?::\/\/|@)github\.com[\/:]([^\/:]+)\/(.+)/i
        let [, user3, repo] = text.match(regex1) || []
        repo = repo.replace(/.git$/, '')
        let url = `https://api.github.com/repos/${user3}/${repo}/zipball`
        let filename = (await fetch(url, {method: 'HEAD'})).headers.get('content-disposition').match(/attachment; filename=(.*)/)[1]
        await client.sendMessage(m.chat, { document: { url: url }, fileName: filename+'.zip', mimetype: 'application/zip' }, { quoted: fq })
        await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
    } catch (err) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
        m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Git clone failed. Skill issue.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot")
    }
    }