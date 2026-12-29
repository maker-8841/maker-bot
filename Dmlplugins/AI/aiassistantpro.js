import { sendInteractive } from '../../lib/sendInteractive.js';
import { groqChat } from '../../lib/groqChat.js';

const conversations = new Map();
const MAX_HISTORY = 12;
const MAX_SESSIONS = 500;
const MAX_LENGTH = 3500;

function getSessionKey(m) {
    return `${m.chat}:${m.sender || m.key?.participant || 'user'}`;
}

function splitMessage(text, max = MAX_LENGTH) {
    const parts = [];
    let remaining = String(text || '');

    while (remaining.length > max) {
        let cut = remaining.lastIndexOf('\n', max);

        if (cut < max * 0.5) {
            cut = remaining.lastIndexOf(' ', max);
        }

        if (cut < max * 0.5) {
            cut = max;
        }

        parts.push(remaining.slice(0, cut).trim());
        remaining = remaining.slice(cut).trim();
    }

    if (remaining) parts.push(remaining);

    return parts;
}

async function react(client, m, emoji) {
    await client.sendMessage(m.chat, {
        react: {
            text: emoji,
            key: m.reactKey || m.key
        }
    }).catch(() => {});
}

async function sendReply(client, m, reply) {
    const parts = splitMessage(reply);

    for (let i = 0; i < parts.length; i++) {
        const message =
            `╭─❏ 「 AI ASSISTANT PRO 」\n` +
            `${parts[i]}\n` +
            `╰───────────────\n` +
            `> © MAKER-BOT`;

        await sendInteractive(client, m, message);
    }
}

export default {
    name: 'aiassistantpro',
    aliases: ['aipro', 'askpro', 'makerai'],
    description: 'Advanced AI Assistant with conversation memory',

    run: async (context) => {
        const { client, m, text, prefix } = context;
        const input = String(text || '').trim();
        const sessionKey = getSessionKey(m);

        if (['reset', 'clear', 'new'].includes(input.toLowerCase())) {
            conversations.delete(sessionKey);

            await react(client, m, '✅');

            return sendInteractive(
                client,
                m,
                `╭─❏ 「 AI ASSISTANT PRO 」\n` +
                `│ Your conversation has been reset.\n` +
                `│ Previous conversation history has been cleared.\n` +
                `╰───────────────\n` +
                `> © MAKER-BOT`
            );
        }

        if (['help', 'menu'].includes(input.toLowerCase())) {
            return sendInteractive(
                client,
                m,
                `╭─❏ 「 AI ASSISTANT PRO 」\n` +
                `│ AI Assistant Pro is ready to help.\n` +
                `│\n` +
                `│ Usage:\n` +
                `│ ${prefix || '.'}aipro habari za teknolojia\n` +
                `│ ${prefix || '.'}aipro niandikie tangazo\n` +
                `│ ${prefix || '.'}aipro explain coding\n` +
                `│\n` +
                `│ Reset mazungumzo:\n` +
                `│ ${prefix || '.'}aipro reset\n` +
                `╰───────────────\n` +
                `> © MAKER-BOT`
            );
        }

        if (!input) {
            return sendInteractive(
                client,
                m,
                `╭─❏ 「 AI ASSISTANT PRO 」\n` +
                `│ Tell me what you need help with.\n` +
                `│\n` +
                `│ Example:\n` +
                `│ ${prefix || '.'}aipro Help me write an announcement\n` +
                `│\n` +
                `│ Use reset to start a new conversation.\n` +
                `╰───────────────\n` +
                `> © MAKER-BOT`
            );
        }

        await react(client, m, '⌛');

        try {
            let history = conversations.get(sessionKey) || [];

            const messages = [
                {
                    role: 'system',
                    content:
                        'You are AI Assistant Pro, an advanced, intelligent, helpful and professional assistant inside MAKER-BOT WhatsApp bot. ' +
                        'Answer in the same language used by the user. ' +
                        'Use clear and practical explanations. ' +
                        'For coding requests, provide complete and correct code when requested. ' +
                        'For business writing, produce polished, ready-to-use content. ' +
                        'Do not invent facts. If you are unsure, say so. ' +
                        'Be respectful, accurate and concise.'
                },
                ...history,
                {
                    role: 'user',
                    content: input
                }
            ];

            const result = await groqChat({
                messages,
                temperature: 0.7,
                max_tokens: 2048
            });

            const reply = String(result.reply || '').trim();

            if (!reply) {
                throw new Error('The AI did not return a response. Please try again.');
            }

            history.push(
                { role: 'user', content: input },
                { role: 'assistant', content: reply }
            );

            history = history.slice(-MAX_HISTORY);

            if (conversations.size >= MAX_SESSIONS && !conversations.has(sessionKey)) {
                const oldestKey = conversations.keys().next().value;
                if (oldestKey) conversations.delete(oldestKey);
            }

            conversations.set(sessionKey, history);

            await react(client, m, '✅');
            await sendReply(client, m, reply);

        } catch (error) {
            console.error('AI ASSISTANT PRO ERROR:', error);

            await react(client, m, '❌');

            await sendInteractive(
                client,
                m,
                `╭─❏ 「 AI ASSISTANT PRO 」\n` +
                `│ Unable to get a response right now.\n` +
                `│ ${String(error.message || error).slice(0, 700)}\n` +
                `│ Please try again.\n` +
                `╰───────────────\n` +
                `> © MAKER-BOT`
            );
        }
    }
};
