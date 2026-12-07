const fetch = require('node-fetch');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
    const { GROQ_API_KEY: GROQ_KEY } = require('../../keys');
    module.exports = async (context) => {
        const { client, m, text, prefix } = context;
        const fq = getFakeQuoted(m);
        if (!text) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • Give me something to work with.\n║  • Example: ${prefix}gemini What is AI?\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
        if (!GROQ_KEY || GROQ_KEY === 'REPLACE_WITH_YOUR_GROQ_API_KEY_HERE') return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • GROQ_API_KEY not set in keys.js\n║  • Get one free at console.groq.com\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
        try {
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
            const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${GROQ_KEY}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: 'llama-3.3-70b-versatile',
                    messages: [
                        { role: 'system', content: 'You are Gemini, Google\'s most advanced AI. Be thorough, accurate, and slightly sophisticated in your answers.' },
                        { role: 'user', content: text }
                    ],
                    max_tokens: 1024, temperature: 0.7
                })
            });
            if (!res.ok) throw new Error(`API error: ${res.status}`);
            const data = await res.json();
            const reply = data.choices?.[0]?.message?.content?.trim();
            if (!reply) throw new Error('Empty AI response.');
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
            await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Gᴇᴍɪɴɪ Rᴇsᴘᴏɴsᴇ \n║  • \n║  • ${reply}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
        } catch (error) {
            console.error('Gemini command error:', error);
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
            return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • Gemini crashed. ${error.message}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
        }
    };
    