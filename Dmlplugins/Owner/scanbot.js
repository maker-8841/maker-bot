import { requireOwnerOrDeveloper } from '../../utils/botUtil/OwnerDeveloperDiagnostics.js';

function formatReport(report, mode) {
  if (!report) return '❌ Ukaguzi haujakamilika. Angalia Heroku logs.';
  const issues = Array.isArray(report.issues) ? report.issues : [];
  const lines = [
    '🛠️ *MAKER-BOT — ' + (mode === 'fix' ? 'SAFE FIX' : 'SYSTEM SCAN') + '*',
    '',
    'Hali: ' + String(report.level || 'unknown').toUpperCase(),
    'WhatsApp: ' + (report.whatsappConnected ? 'Imeunganishwa' : 'Haijaunganishwa'),
    'AutoPost: ' + (report.autoPostEnabled ? 'Imewashwa' : 'Imezimwa'),
    'Scheduler: ' + (report.schedulerRunning ? 'Inaendelea' : 'Imesimama'),
    'Commands: ' + Number(report.commandsLoaded || 0),
    'Plugins zilizoshindwa: ' + Number(report.pluginsFailed || 0),
    ''
  ];

  if (!issues.length) {
    lines.push('✅ Hakuna tatizo lililogunduliwa kwenye ukaguzi huu.');
  } else {
    lines.push('Matatizo yaliyogunduliwa:');
    for (const [i, issue] of issues.entries()) {
      lines.push(
        '',
        (i + 1) + '. ' + String(issue.title || issue.code || 'Tatizo'),
        'Maelezo: ' + String(issue.detail || '').slice(0, 300),
        'Hatua: ' + String(issue.recommendation || 'Kagua logs.').slice(0, 300)
      );
    }
  }

  if (mode === 'fix') {
    lines.push(
      '',
      '🔧 Ukaguzi umeendesha marekebisho salama yanayoruhusiwa (ikiwemo kurejesha AutoPost scheduler inapowezekana).',
      '🔒 Session/auth, credentials na API keys hazijaguswa.',
      report.whatsappConnected
        ? 'WhatsApp imeunganishwa; kagua hali ya matatizo yaliyobaki hapo juu.'
        : 'WhatsApp haijaunganishwa. Reconnect inahitaji utaratibu wa kawaida; Session/auth haijafutwa wala kubadilishwa.'
    );
  }
  lines.push('', 'Muda: ' + String(report.checkedAt || new Date().toISOString()));
  return lines.join('\n');
}

export default {
  name: 'scanbot',
  aliases: ['fixbot', 'botstatus', 'botcheck'],
  description: 'Owner-only MAKER-BOT diagnostics and safe recovery. Use .scanbot or .fixbot',
  run: async (context) => {
    if (!(await requireOwnerOrDeveloper(context))) return;
      const { client, m } = context;
      const privateChat = m.isGroup ? m.sender : m.chat;
      const command = String(context.command || context.cmd || '').toLowerCase();
      const mode = command.includes('fixbot') ? 'fix' : 'scan';
      const scan = globalThis.runMakerBotScan;
      if (typeof scan !== 'function') {
        return client.sendMessage(privateChat, { text: '❌ Mfumo wa ukaguzi haujapakiwa. Jaribu baada ya bot kuanza upya.' });
      }
      await client.sendMessage(m.chat, { react: { text: '🔎', key: m.reactKey } }).catch(() => {});
      try {
        const report = await scan(mode);
        await client.sendMessage(privateChat, { text: formatReport(report, mode) });
      } catch (error) {
        await client.sendMessage(privateChat, {
          text: '❌ Ukaguzi umeshindwa: ' + String(error?.message || error).slice(0, 300)
        });
      }
  }
};