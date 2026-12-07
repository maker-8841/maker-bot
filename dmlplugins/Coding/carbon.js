module.exports = async (context) => {
    const { client, m, text, botname } = context;
    const fq = getFakeQuoted(m);
  const fetch = require('node-fetch');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
    let cap = `╔═✦「 Maker-Bot 」✦═╗\n   ║  CARBON \n║  • \n║  • Converted By ${botname}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`;
    if (m.quoted && m.quoted.text) {
      const forq = m.quoted.text;
      try {
        let response = await fetch('https://carbonara.solopov.dev/api/cook', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            code: forq,
            backgroundColor: '#1F816D',
          }),
        });
        if (!response.ok) return m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • API failed to fetch a valid response.\n║  • Try again later, genius.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot')
        let per = await response.buffer();
        await client.sendMessage(m.chat, { image: per, caption: cap }, { quoted: fq });
      } catch (error) {
        m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • An error occured, you broke it.\n║  • ${error}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`)
      }
    } else {
      m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  CARBON \n║  • \n║  • Quote a code message, idiot.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
    }
  }