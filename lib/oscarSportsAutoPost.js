import crypto from 'crypto';

const SPORTS = ['football', 'basketball', 'cricket', 'tennis'];
const API_BASE = 'https://sportscore.com/api/widget/matches/';
const OSCAR_LINK = 'https://reactoscar.dev';
const ZONE = 'Africa/Dar_es_Salaam';
const POLL_MS = 15 * 60 * 1000;
let timer = null;
let busy = false;
const runtime = {
  started: false, running: false, startedAt: null, lastCheckAt: null,
  lastSuccessAt: null, lastError: null, lastErrorAt: null,
  apiBySport: {}, matchesFound: 0, postsSent: 0, lastPostAt: null,
  lastPostMatch: null, channelJid: null, intervalMinutes: 15
};

export function getOscarSportsStatus() {
  return {
    ...runtime,
    apiBySport: { ...runtime.apiBySport },
    running: Boolean(timer) && runtime.running
  };
}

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
  return `${heading}\n\n${sportLabel(event.sport)}\n${event.competition ? `Mashindano: ${event.competition}\n` : ''}Mchezo: ${event.participants}\nTarehe na muda: ${when} (EAT)\n\n📺 Kituo cha TV: Hakijathibitishwa kwenye chanzo hiki.\n\nTaarifa zaidi na huduma za myTV: ${OSCAR_LINK}\n\nChanzo cha ratiba: https://sportscore.com`;
}

export function startOscarSportsAutoPost({ sock, channelJid, readState, writeState }) {
  stopOscarSportsAutoPost();
  runtime.started = false;
  runtime.running = false;
  runtime.channelJid = channelJid || null;
  if (!sock || !channelJid || typeof readState !== 'function' || typeof writeState !== 'function') {
    runtime.lastError = 'Oscar scheduler haijaanza: socket, channel JID au state callbacks hazipo.';
    runtime.lastErrorAt = new Date().toISOString();
    return;
  }
  runtime.started = true;
  runtime.running = true;
  runtime.startedAt = new Date().toISOString();
  runtime.lastError = null;
  const run = async () => {
    if (busy || !sock?.user?.id || !(sock?.ws?.isOpen === true || sock?.ws?.readyState === 1)) return;
    busy = true;
    runtime.lastCheckAt = new Date().toISOString();
    runtime.matchesFound = 0;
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
        const rows = eventRows(payload);
        runtime.apiBySport[sport] = { ok: true, checkedAt: new Date().toISOString(), rowsReceived: rows.length };
        for (const raw of rows) {
          const event = normalizeEvent(raw, sport);
          if (!event) continue;
          const now = Date.now();
          if (event.start.getTime() < now - 60 * 60 * 1000 || event.start.getTime() > now + 14 * 24 * 60 * 60 * 1000) continue;
          if (/finished|ended|cancelled|postponed|complete/.test(event.status)) continue;
          runtime.matchesFound++;
          const fingerprint = crypto.createHash('sha256').update(`${event.participants}|${event.competition}|${event.start.toISOString()}`).digest('hex');
          const previous = sent[event.key];
          if (previous?.fingerprint === fingerprint && previous.status === 'sent') continue;
          const changed = Boolean(previous?.fingerprint && previous.fingerprint !== fingerprint);
          const result = await sock.sendMessage(channelJid, { text: formatPost(event, changed) });
          sent[event.key] = { fingerprint, status: 'sent', sentAt: new Date().toISOString(), whatsappMessageId: result?.key?.id || null };
          runtime.postsSent++;
          runtime.lastPostAt = new Date().toISOString();
          runtime.lastPostMatch = event.participants;
          await writeState({ ...state, oscarSportsDeliveries: Object.fromEntries(Object.entries(sent).slice(-500)) });
        }
      }
      runtime.lastSuccessAt = new Date().toISOString();
      runtime.lastError = null;
      runtime.lastErrorAt = null;
    } catch (error) {
      runtime.lastError = String(error?.message || error).slice(0, 400);
      runtime.lastErrorAt = new Date().toISOString();
      console.error('[OSCAR SPORTS AUTO-POST] Check failed:', runtime.lastError);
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
  runtime.running = false;
}
