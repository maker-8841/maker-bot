import { getSettings, updateSetting } from '../../database/config.js';

function getUserNumber(m) {
    const raw = String(m?.sender || m?.key?.participant || m?.key?.remoteJid || '');
    let number = raw.split('@')[0].split(':')[0].replace(/\\D/g, '');
    if (raw.endsWith('@lid') && globalThis.resolvePhoneFromLid) {
        const resolved = globalThis.resolvePhoneFromLid(raw);
        if (resolved) number = String(resolved).replace(/\\D/g, '');
    }
    return number;
}

function keyFor(number) {
    return `ai_training_${number}`;
}

function box(lines) {
    return `╭─❏ 「 MAKER AI TRAINING 」\\n${lines.map(line => `│ ${line}`).join('\\n')}\\n╰───────────────\\n> © Maker Tech`;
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
        aliases: ['ait each', 'trainai'],
        description: 'Teach your own AI customer answers',
        run: async ({ client, m, text, prefix }) => {
            const number = getUserNumber(m);
            if (!number || number.length < 7) {
                return client.sendMessage(m.chat, { text: box(['Imeshindikana kutambua namba yako ya WhatsApp.']) });
            }
            const raw = String(text || '').trim();
            const separator = raw.indexOf('|');
            if (separator < 1 || separator === raw.length - 1) {
                return client.sendMessage(m.chat, { text: box([
                    `Matumizi: ${prefix}teach swali | jibu`,
                    'Mfano: .teach Mnafanya kazi saa ngapi? | Tunapatikana Jumatatu hadi Jumamosi, saa 2 asubuhi hadi 12 jioni.',
                    `Orodha: ${prefix}teachlist`,
                    `Futa moja: ${prefix}teachdelete 1`,
                    `Futa zote: ${prefix}teachclear`
                ]) });
            }
            const question = raw.slice(0, separator).trim();
            const answer = raw.slice(separator + 1).trim();
            if (question.length < 3 || answer.length < 2 || question.length > 500 || answer.length > 1200) {
                return client.sendMessage(m.chat, { text: box(['Swali liwe na herufi 3–500 na jibu liwe na herufi 2–1200.']) });
            }
            const rows = await readTraining(number);
            const existing = rows.findIndex(item => String(item.question).toLowerCase() === question.toLowerCase());
            if (existing >= 0) rows[existing] = { question, answer, updatedAt: new Date().toISOString() };
            else {
                if (rows.length >= 40) return client.sendMessage(m.chat, { text: box(['Umefikia kikomo cha maswali 40. Futa baadhi kabla ya kuongeza mengine.']) });
                rows.push({ question, answer, createdAt: new Date().toISOString() });
            }
            await saveTraining(number, rows);
            return client.sendMessage(m.chat, { text: box([existing >= 0 ? 'Jibu lako limeboreshwa.' : 'Swali na jibu vimehifadhiwa.', 'AI itatumia maelezo haya inapopata swali linalohusiana.']) });
        }
    },
    {
        name: 'teachlist',
        aliases: ['aitrainlist'],
        description: 'List your AI training answers',
        run: async ({ client, m, prefix }) => {
            const number = getUserNumber(m);
            const rows = await readTraining(number);
            if (!rows.length) return client.sendMessage(m.chat, { text: box([`Bado hujafundisha AI. Tumia ${prefix}teach swali | jibu`]) });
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
                return client.sendMessage(m.chat, { text: box(['Taja namba ya swali kutoka kwenye .teachlist.']) });
            }
            rows.splice(index - 1, 1);
            await saveTraining(number, rows);
            return client.sendMessage(m.chat, { text: box([`Jibu namba ${index} limefutwa kwenye mafunzo yako.`]) });
        }
    },
    {
        name: 'teachclear',
        aliases: ['aicleartraining'],
        description: 'Clear all your AI training entries',
        run: async ({ client, m, text }) => {
            const number = getUserNumber(m);
            if (String(text || '').trim().toLowerCase() !== 'confirm') {
                return client.sendMessage(m.chat, { text: box(['Hii itafuta mafunzo yako yote.', 'Thibitisha kwa kuandika .teachclear confirm']) });
            }
            await saveTraining(number, []);
            return client.sendMessage(m.chat, { text: box(['Mafunzo yako yote yamefutwa.']) });
        }
    }
];
