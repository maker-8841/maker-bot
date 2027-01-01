import { requireOwnerOrDeveloper } from '../../utils/botUtil/OwnerDeveloperDiagnostics.js';
import { getOscarSportsStatus } from '../../lib/oscarSportsAutoPost.js';

function showTime(value) {
  if (!value) return 'Bado';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return String(value);
  return new Intl.DateTimeFormat('sw-TZ', {
    timeZone: 'Africa/Dar_es_Salaam',
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  }).format(date) + ' EAT';
}

function makeReport(status) {
  const lines = [
    '🔎 *MAKER-BOT — OSCAR SPORTS STATUS*',
    '',
    'Oscar AutoPost: ' + (status.started && status.running ? '🟢 Scheduler imewashwa' : '🔴 Scheduler haifanyi kazi'),
    'Chanzo cha ratiba: SportScore API',
    'Huduma ya Oscar/myTV: https://reactoscar.dev',
    'Michezo: Football, Basketball, Cricket, Tennis',
    'Mzunguko: Kila dakika 15',
    'Muda: Africa/Dar_es_Salaam (EAT)',
    '',
    '*Ukaguzi wa API kwa kila mchezo:*'
  ];

  for (const sport of ['football', 'basketball', 'cricket', 'tennis']) {
    const item = status.apiBySport?.[sport];
    const label = sport.charAt(0).toUpperCase() + sport.slice(1);
    lines.push(label + ': ' + (item ? (item.ok ? '✅ API imejibu; rekodi ' + Number(item.rowsReceived || 0) : '❌ ' + String(item.error || 'API imekataa').slice(0, 110)) : '⏳ Bado haijakaguliwa'));
  }

  lines.push(
    '',
    'Ukaguzi wa mwisho: ' + showTime(status.lastCheckAt),
    'Mafanikio ya mwisho ya API: ' + showTime(status.lastSuccessAt),
    'Mechi zilizopatikana kwenye ukaguzi wa mwisho: ' + Number(status.matchesFound || 0),
    'Posts zilizotumwa tangu bot ianze: ' + Number(status.postsSent || 0),
    'Post ya mwisho: ' + (status.lastPostMatch || 'Bado hakuna'),
    'Muda wa post ya mwisho: ' + showTime(status.lastPostAt),
    'Channel JID: ' + (status.channelJid || 'Haijawekwa'),
    '',
    status.lastError
      ? '❌ *Hitilafu ya mwisho:* ' + String(status.lastError).slice(0, 350) + '\nMuda: ' + showTime(status.lastErrorAt)
      : (status.lastSuccessAt ? '✅ Hakuna hitilafu kwenye ukaguzi wa mwisho.' : '⚠️ Bado hakuna ukaguzi uliofanikiwa; subiri log au kagua baada ya bot kuunganishwa.'),
    '',
    'Kumbuka: Hii ni hali ya runtime ya bot hii; haithibitishi matangazo yajayo kabla hayajatokea.'
  );
  return lines.join('\n');
}

export default {
  name: 'oscarstatus',
  aliases: ['oscarcheck', 'oscar'],
  description: 'Owner-only status ya Oscar Sports AutoPost na SportScore API.',
  run: async (context) => {
    if (!(await requireOwnerOrDeveloper(context))) return;
      const { client, m } = context;
      const status = getOscarSportsStatus();
      await client.sendMessage(m.chat, { react: { text: '🔎', key: m.reactKey } }).catch(() => {});
      const privateChat = m.isGroup ? m.sender : m.chat;
      await client.sendMessage(privateChat, { text: makeReport(status) });
  }
};