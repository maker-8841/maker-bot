const fetch = require('node-fetch');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = {
      name: 'imagine',
      aliases: ['aiimage', 'dream', 'generate'],
      description: 'Generates AI images from text prompts using Pollinations.ai',
      run: async (context) => {
          const { client, m, prefix, botname } = context;
          const fq = getFakeQuoted(m);
          const prompt = m.body.replace(new RegExp(`^${prefix}(imagine|aiimage|dream|generate)\\s*`, 'i'), '').trim();
          if (!prompt) {
              return client.sendMessage(m.chat, {
                  text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • Forgot the prompt? Typical.\n║  • Example: ${prefix}imagine a cat playing football\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`,
                  mentions: [m.sender]
              }, { quoted: fq });
          }
          try {
              await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
              const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=768&height=768&model=flux&nologo=true&seed=${Math.floor(Math.random() * 99999)}`;
              const imgRes = await fetch(imageUrl, { timeout: 60000 });
              if (!imgRes.ok) throw new Error(`Image generation failed: ${imgRes.status}`);
              const buffer = Buffer.from(await imgRes.arrayBuffer());
              await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
              await client.sendMessage(
                  m.chat,
                  {
                      image: buffer,
                      caption: `╔═✦「 Maker-Bot 」✦═╗\n   ║  Aɪ Iᴍᴀɢᴇ \n║  • \n║  • Prompt: ${prompt}\n║  • Powered by ${botname}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
                  },
                  { quoted: fq }
              );
          } catch (error) {
              console.error('Imagine command error:', error);
              await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
              await client.sendMessage(m.chat, {
                  text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  Fᴀɪʟᴇᴅ \n║  • \n║  • Image generation failed.\n║  • ${error.message}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
              }, { quoted: fq });
          }
      }
  };
  