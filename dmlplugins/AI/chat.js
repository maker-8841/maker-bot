const fetch = require('node-fetch');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
    const { GROQ_API_KEY: GROQ_KEY } = require('../../keys');
    const { getConversationHistory, addConversationMessage, clearConversationHistory } = require('../../Database/config');
    module.exports = async (context) => {
        const { client, m, text, prefix } = context;
        const fq = getFakeQuoted(m);
        const num = m.sender;
        if (!text) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • Give me something to work with.\n║  • Chats are stored for context.\n║  • To clear history: ${prefix}chat --reset\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
        if (text.toLowerCase().includes('--reset')) {
            await clearConversationHistory(num);
            return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Cʜᴀᴛ Rᴇsᴇᴛ \n║  • \n║  • Conversation history cleared.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
        }
        if (!GROQ_KEY || GROQ_KEY === 'REPLACE_WITH_YOUR_GROQ_API_KEY_HERE') return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • GROQ_API_KEY not set in keys.js\n║  • Get one free at console.groq.com\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
        try {
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
            const history = await getConversationHistory(num);
            const messages = [
                { role: 'system', content: 'You are a highly intelligent AI assistant with memory. Be helpful, accurate, and conversational.' },
                ...history.slice(-10).map(h => ({ role: h.role, content: h.content })),
                { role: 'user', content: text }
            ];
            const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${GROQ_KEY}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ model: 'llama-3.3-70b-versatile', messages, max_tokens: 1024, temperature: 0.7 })
            });
            if (!res.ok) throw new Error(`API error: ${res.status}`);
            const data = await res.json();
            const reply = data.choices?.[0]?.message?.content?.trim();
            if (!reply) throw new Error('Empty response.');
            await addConversationMessage(num, 'user', text);
            await addConversationMessage(num, 'assistant', reply);
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
            await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Cʜᴀᴛ \n║  • \n║  • ${reply}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
        } catch (error) {
            console.error('chat error:', error);
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
            m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • ${error.message}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
        }
    };
    