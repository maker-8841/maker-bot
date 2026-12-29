// Bug reports are delivered privately to the MAKER-BOT owner.
// Keep this recipient fixed so a deployment Config Var cannot redirect reports.
const BUG_REPORT_NUMBER = '255757518841';
const DEV_JID = `${BUG_REPORT_NUMBER}@s.whatsapp.net`;

function formatBox(lines) {
    const body = (Array.isArray(lines) ? lines : [lines])
        .map(line => `│ ${line}`)
        .join('\n');
    return `╭─❏ 「 Bᴜɢ」\n│\n${body}\n╰───────────────\n> ©𝐏𝐨𝐰𝐞𝐫𝐞𝐝 𝐁𝐲 Maker Tech`;
}

export default {
    name: 'bug',
    aliases: ['feedback', 'bugreport'],
    description: 'Report a bug privately to the MAKER-BOT owner',
    run: async (context) => {
        const { client, m, text, prefix } = context;
        await client.sendMessage(m.chat, {
            react: { text: '⌛', key: m.reactKey }
        }).catch(() => {});

        const quotedText = m.quoted?.text || m.quoted?.body || '';
        const reportText = String(text || quotedText || '').trim();

        if (!reportText) {
            return client.sendMessage(m.chat, {
                text: formatBox([
                    `Usage: *${prefix}bug <describe the issue>*`,
                    `Or reply to the message related to the issue, then type *${prefix}bug*`,
                    '',
                    `Example: *${prefix}bug the play command is not working*`
                ])
            });
        }

        // Avoid oversized WhatsApp messages while retaining useful diagnostic detail.
        const safeReport = reportText.slice(0, 3500);
        const senderJid = String(
            m.sender || m.key?.participant || m.key?.remoteJid || ''
        );
        const senderNumber = senderJid.endsWith('@s.whatsapp.net')
            ? senderJid.split('@')[0].split(':')[0].replace(/\D/g, '')
            : 'Unavailable';
        const chatType = m.isGroup ? `Group: ${m.chat}` : 'Private chat';
        const now = new Date().toLocaleString('en-GB', {
            timeZone: 'Africa/Dar_es_Salaam'
        });

        const ownerMessage = [
            '╭─❏ 「 🐛 MAKER-BOT BUG REPORT」',
            '│',
            `│ From: ${senderNumber}`,
            `│ Name: ${String(m.pushName || 'Unknown').slice(0, 80)}`,
            `│ Chat: ${chatType}`,
            `│ Time: ${now}`,
            '│',
            '│ Issue:',
            ...safeReport.split('\n').map(line => `│ ${line}`),
            '╰───────────────',
            '> © Maker Tech'
        ].join('\n');

        try {
            await client.sendMessage(DEV_JID, { text: ownerMessage });
            await client.sendMessage(m.chat, {
                react: { text: '✅', key: m.reactKey }
            }).catch(() => {});
            return client.sendMessage(m.chat, {
                text: formatBox([
                    'Your report has been sent privately to the MAKER-BOT owner.',
                    '',
                    'Thank you for helping improve the bot.'
                ])
            });
        } catch (error) {
            console.error('[BUG REPORT] Private delivery failed:', error?.message || error);
            await client.sendMessage(m.chat, {
                react: { text: '❌', key: m.reactKey }
            }).catch(() => {});
            return client.sendMessage(m.chat, {
                text: formatBox([
                    'Unable to send your report right now.',
                    'Please try again later.'
                ])
            });
        }
    }
};
