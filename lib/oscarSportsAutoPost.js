import crypto from 'crypto';

const SPORTS = ['football', 'basketball', 'cricket', 'tennis'];
const API_BASE = 'https://sportscore.com/api/widget/matches/';
const OSCAR_LINK = 'https://reactoscar.dev';
const ZONE = 'Africa/Dar_es_Salaam';
const POLL_MS = 15 * 60 * 1000;
let timer = null;
let busy = false;

function firstValue(...values) {
  return values.find(value => value !== undefined && value !== null && String(value).trim() !== '');
}

function eventRows(payload) {
  if (Array.isArray(payload)) return payload;
  for (const key of ['matches', 'events', 'data', 'results', 'fixtures']) {
    if (Array.isArray(payload?.[key])) return payload[key];
  }
  return [];
}

function getName(value) {
  if (typeof value === 'string') return value.trim();
  return String(firstValue(value?.name, value?.title, value?.shortName, value?.short_name, '')).trim();
}

function normalizeEvent(row, sport) {
  const home = getName(firstValue(row?.home, row?.homeTeam, row?.home_team, row?.competitors?.[0], row?.participants?.[0]));
  const away = getName(firstValue(row?.away, row?.awayTeam, row?.away_team, row?.competitors?.[1], row?.participants?.[1]));
  const title = String(firstValue(row?.name, row?.title, row?.matchName, row?.match_name, '')).trim();
  const startRaw = firstValue(
    row?.startTime, row?.start_time, row?.kickoff, row?.kickoffTime, row?.kickoff_time,
    row?.scheduledAt, row?.scheduled_at, row?.dateTime, row?.datetime, row?.start, row?.date
  );
  const start = startRaw ? new Date(typeof startRaw === 'number' && startRaw < 1e12 ? startRaw * 1000 : startRaw) : null;
  if (!start || !Number.isFinite(start.getTime())) return null;
  const participants = home && away ? `${home} vs ${away}` : title;
  if (!participants) return null;
  const competition = String(firstValue(
    row?.competition?.name, row?.league?.name, row?.tournament?.name,
    row?.competitionName, row?.leagueName, row?.tournamentName, ''
  )).trim();
  const id = String(firstValue(row?.id, row?.matchId, row?.match_id, row?.eventId, row?.event_id, '')).trim();
  const key = id || crypto.createHash('sha256').update(`${sport}|${participants}|${start.toISOString()}`).digest('hex').slice(0, 32);
  const status = String(firstValue(row?.status?.type, row?.status, row?.state, '')).toLowerCase();
  return { key, sport, participants, competition, start, status };
}

function sportLabel(sport) {
  return ({ football: '⚽ Football', basketball: '🏀 Basketball', cricket: '🏏 Cricket', tennis: '🎾 Tennis' })[sport] || sport;
}

function formatPost(event, changed = false) {
  const when = new Intl.DateTimeFormat('sw-TZ', {
    timeZone: ZONE, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false
  }).format(event.start);
  const heading = changed ? '📢 MAREKEBISHO YA RATIBA' : '📢 MECHI / MCHEZO MPYA UMETANGAZWA';
  return `${heading}\n\n${sportLabel(event.sport)}\n${event.competition ? `Mashindano: ${event.competition}\n` : ''}Mchezo: ${event.participants}\nTarehe na muda: ${when} (EAT)\n\n📺 Kituo cha TV: Hakijathibitishwa kwenye chanzo hiki.\n\nTaarifa zaidi na huduma za myTV: ${OSCAR_LINK}\n\nChanzo cha ratiba: SportScore (sportscore.com)`;
}

export function startOscarSportsAutoPost({ sock, channelJid, readState, writeState }) {
  stopOscarSportsAutoPost();
  if (!sock || !channelJid || typeof readState !== 'function' || typeof writeState !== 'function') return;
  const run = async () => {
    if (busy || !sock?.user?.id || !(sock?.ws?.isOpen === true || sock?.ws?.readyState === 1)) return;
    busy = true;
    try {
      const state = await readState();
      const sent = state?.oscarSportsDeliveries && typeof state.oscarSportsDeliveries === 'object'
        ? state.oscarSportsDeliveries : {};
      for (const sport of SPORTS) {
        const url = new URL(API_BASE);
        url.searchParams.set('sport', sport);
        url.searchParams.set('limit', '50');
        url.searchParams.set('src', 'maker-bot');
        const response = await fetch(url, { headers: { 'User-Agent': 'MAKER-BOT-Oscar-AutoPost/1.0', 'Accept': 'application/json' }, signal: AbortSignal.timeout(12000) });
        if (!response.ok) throw new Error(`SportScore ${sport}: HTTP ${response.status}`);
        const payload = await response.json();
        for (const raw of eventRows(payload)) {
          const event = normalizeEvent(raw, sport);
          if (!event) continue;
          const now = Date.now();
          if (event.start.getTime() < now - 60 * 60 * 1000 || event.start.getTime() > now + 14 * 24 * 60 * 60 * 1000) continue;
          if (/finished|ended|cancelled|postponed|complete/.test(event.status)) continue;
          const fingerprint = crypto.createHash('sha256').update(`${event.participants}|${event.competition}|${event.start.toISOString()}`).digest('hex');
          const previous = sent[event.key];
          if (previous?.fingerprint === fingerprint && previous.status === 'sent') continue;
          const changed = Boolean(previous?.fingerprint && previous.fingerprint !== fingerprint);
          const message = formatPost(event, changed);
          const result = await sock.sendMessage(channelJid, { text: message });
          sent[event.key] = { fingerprint, status: 'sent', sentAt: new Date().toISOString(), whatsappMessageId: result?.key?.id || null };
          await writeState({ ...state, oscarSportsDeliveries: Object.fromEntries(Object.entries(sent).slice(-500)) });
        }
      }
    } catch (error) {
      console.error('[OSCAR SPORTS AUTO-POST] Check failed:', error?.message || error);
    } finally {
      busy = false;
    }
  };
  timer = setInterval(run, POLL_MS);
  run().catch(() => {});
  console.log('[OSCAR SPORTS AUTO-POST] Started; checking football, basketball, cricket and tennis every 15 minutes.');
}

export function stopOscarSportsAutoPost() {
  if (timer) clearInterval(timer);
  timer = null;
}
