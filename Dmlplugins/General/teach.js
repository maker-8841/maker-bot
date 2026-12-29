import { getSettings, updateSetting } from '../../database/config.js';

function getUserNumber(m) {
    const raw = String(m?.sender || m?.key?.participant || m?.key?.remoteJid || '');
    let number = raw.split('@')[0].split(':')[0].replace(/\D/g, '');
    if (raw.endsWith('@lid') && globalThis.resolvePhoneFromLid) {
        const resolved = globalThis.resolvePhoneFromLid(raw);
        if (resolved) number = String(resolved).replace(/\D/g, '');
    }
    return number;
}

function keyFor(number) {
    return `ai_training_${number}`;
}

function box(lines) {
    return `╭─❏ 「 MAKER AI TRAINING 」\n${lines.map(line => `│ ${line}`).join('\n')}\n╰───────────────\n> © Maker Tech`;
}

async function readTraining(number) {
    const settings = await getSettings();
    const rows = settings?.[keyFor(number)];
    return Array.isArray(rows) ? rows : [];
}

async function saveTraining(number, rows) {
    await updateSetting(keyFor(number), rows);
}

export default [
    {
        name: 'teach',
        aliases: ['aiteach', 'trainai'],
        description: 'Teach your own AI customer answers',
        run: async ({ client, m, text, prefix }) => {
            const number = getUserNumber(m);
            if (!number || number.length < 7) {
                return client.sendMessage(m.chat, { text: box(['Unable to identify your WhatsApp number.']) });
            }
            const raw = String(text || '').trim();
            const separator = raw.indexOf('|');
            if (separator < 1 || separator === raw.length - 1) {
                return client.sendMessage(m.chat, { text: box([
                    `Usage: ${prefix}teach question | answer`,
                    'Example: .teach What are your business hours? | We are open Monday to Saturday, 8:00 AM to 6:00 PM.',
                    `List: ${prefix}teachlist`,
                    `Delete one: ${prefix}teachdelete 1`,
                    `Delete all: ${prefix}teachclear`
                ]) });
            }
            const question = raw.slice(0, separator).trim();
            const answer = raw.slice(separator + 1).trim();
            if (question.length < 3 || answer.length < 2 || question.length > 500 || answer.length > 1200) {
                return client.sendMessage(m.chat, { text: box(['The question must be 3–500 characters, and the answer must be 2–1,200 characters.']) });
            }
            const rows = await readTraining(number);
            const existing = rows.findIndex(item => String(item.question).toLowerCase() === question.toLowerCase());
            if (existing >= 0) rows[existing] = { question, answer, updatedAt: new Date().toISOString() };
            else {
                if (rows.length >= 40) return client.sendMessage(m.chat, { text: box(['You have reached the 40-question limit. Delete some entries before adding more.']) });
                rows.push({ question, answer, createdAt: new Date().toISOString() });
            }
            await saveTraining(number, rows);
            return client.sendMessage(m.chat, { text: box([existing >= 0 ? 'Your answer has been updated.' : 'Your question and answer have been saved.', 'The AI will use this information when it receives a related question.']) });
        }
    },
    {
        name: 'teachlist',
        aliases: ['aitrainlist'],
        description: 'List your AI training answers',
        run: async ({ client, m, prefix }) => {
            const number = getUserNumber(m);
            const rows = await readTraining(number);
            if (!rows.length) return client.sendMessage(m.chat, { text: box([`You have not taught the AI yet. Use ${prefix}teach question | answer`]) });
            const lines = rows.map((item, i) => `${i + 1}. ${String(item.question).slice(0, 180)}`);
            return client.sendMessage(m.chat, { text: box(lines) });
        }
    },
    {
        name: 'teachdelete',
        aliases: ['aideleteteach'],
        description: 'Delete one of your AI training entries',
        run: async ({ client, m, text }) => {
            const number = getUserNumber(m);
            const index = Number.parseInt(String(text || '').trim(), 10);
            const rows = await readTraining(number);
            if (!Number.isInteger(index) || index < 1 || index > rows.length) {
                return client.sendMessage(m.chat, { text: box(['Enter a question number from .teachlist.']) });
            }
            rows.splice(index - 1, 1);
            await saveTraining(number, rows);
            return client.sendMessage(m.chat, { text: box([`Training entry #${index} has been deleted.`]) });
        }
    },
    {
        name: 'teachclear',
        aliases: ['aicleartraining'],
        description: 'Clear all your AI training entries',
        run: async ({ client, m, text }) => {
            const number = getUserNumber(m);
            if (String(text || '').trim().toLowerCase() !== 'confirm') {
                return client.sendMessage(m.chat, { text: box(['This will delete all your training entries.', 'Type .teachclear confirm to proceed.']) });
            }
            await saveTraining(number, []);
            return client.sendMessage(m.chat, { text: box(['All your training entries have been deleted.']) });
        }
    }
];
