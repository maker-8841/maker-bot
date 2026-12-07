const axios = require('axios');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'joke',
      aliases: ['jokes', 'lol', 'funny'],
      description: 'Get a random joke',
      run: async (context) => {
          const { client, m } = context;
          const fq = getFakeQuoted(m);
          try {
              const res = await axios.get('https://v2.jokeapi.dev/joke/Any?blacklistFlags=nsfw,racist,sexist&type=twopart', { timeout: 8000 });
              const j = res.data;
              const setup = j.setup || '';
              const delivery = j.delivery || '';
              if (!setup) throw new Error('no joke');
              return client.sendMessage(m.chat, {
                  text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  Jᴏᴋᴇ \n║  • \n║  • 😐 ${setup}\n║  • \n║  • 😂 ${delivery}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
              }, { quoted: fq });
          } catch {
              return client.sendMessage(m.chat, { text: '╔═✦「 Maker-Bot 」✦═╗\n   ║  Jᴏᴋᴇ \n║  • \n║  • Your life is the joke, I\'m too tired to think of another one.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot' }, { quoted: fq });
          }
      }
  };
  