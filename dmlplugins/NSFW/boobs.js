const fetch = require('node-fetch');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'boobs',
      aliases: ['tits', 'boobies'],
      description: 'Get some boobs (NSFW)',
      run: async (context) => {
          const { client, m } = context;
          const fq = getFakeQuoted(m);
          try {
              await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
              const res = await fetch('https://nekobot.xyz/api/image?type=boobs');
              if (!res.ok) throw new Error(`API returned ${res.status}`);
              const data = await res.json();
              if (!data.success || !data.message) throw new Error('No image URL returned');
              await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
              await client.sendMessage(m.chat, {
                  image: { url: data.message },
                  caption: `╔═✦「 Maker-Bot 」✦═╗\n   ║  NSFW \n║  • \n║  • Here's your boobs, you horny bastard.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
              }, { quoted: fq });
          } catch (error) {
              console.error('Boobs error:', error);
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
              await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • Failed to get boobs. You're so\n║  • unlucky even porn hates you.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
      }
  };
  