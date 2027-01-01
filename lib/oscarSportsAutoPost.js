import crypto from 'crypto';

const SPORTS = ['football', 'basketball', 'cricket', 'tennis'];
const API_BASE = 'https://sportscore.com/api/v1/fixtures/';
const OSCAR_LINK = 'https://reactoscar.dev';
const ZONE = 'Africa/Dar_es_Salaam';
const POLL_MS = 15 * 60 * 1000;
const MAX_DELIVERIES = 1000;
const MAX_MATCHES_PER_POST = 180;

let timer = null;
let busy = false;
const runtime = {
  started: false, running: false, startedAt: null, lastCheckAt: null,
  lastSuccessAt: null, lastError: null, lastErrorAt: null,
  apiBySport: {}, matchesFound: 0, postsSent: 0, lastPostAt: null,
  lastPostMatch: null, channelJid: null, intervalMinutes: 15
};

export function getOscarSportsStatus() {
  return { ...runtime, apiBySport: { ...runtime.apiBySport }, running: Boolean(timer) && runtime.running };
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

function getBroadcaster(row) {
  const raw = firstValue(
    row?.broadcast?.name, row?.broadcast?.channel, row?.broadcastChannel,
    row?.broadcast_channel, row?.tvChannel, row?.tv_channel,
    row?.channel?.name, row?.channel, row?.broadcaster?.name,
    row?.broadcaster, row?.tv?.name, row?.tv?.channel
  );
  if (Array.isArray(raw)) return raw.map(getName).filter(Boolean).join(', ');
  return getName(raw);
}

export function normalizeEvent(row, sport) {
  const home = getName(firstValue(row?.home, row?.homeTeam, row?.home_team, row?.competitors?.[0], row?.participants?.[0]));
  const away = getName(firstValue(row?.away, row?.awayTeam, row?.away_team, row?.competitors?.[1], row?.participants?.[1]));
  const title = String(firstValue(row?.name, row?.title, row?.matchName, row?.match_name, '')).trim();
  const startRaw = firstValue(
    row?.startTime, row?.start_time, row?.kickoff, row?.kickoffTime, row?.kickoff_time,
    row?.scheduledAt, row?.scheduled_at, row?.dateTime, row?.datetime, row?.time, row?.start, row?.date
  );
  const start = startRaw ? new Date(typeof startRaw === 'number' && startRaw < 1e12 ? startRaw * 1000 : startRaw) : null;
  if (!start || !Number.isFinite(start.getTime())) return null;
  const participants = home && away ? `${home} vs ${away}` : title;
  if (!participants) return null;
  const competition = String(firstValue(
    row?.competition?.name, row?.competition, row?.league?.name, row?.tournament?.name,
    row?.competitionName, row?.leagueName, row?.tournamentName, ''
  )).trim();
  const broadcaster = getBroadcaster(row);
  const id = String(firstValue(row?.id, row?.matchId, row?.match_id, row?.eventId, row?.event_id, '')).trim();
  const key = id || crypto.createHash('sha256').update(`${sport}|${participants}|${start.toISOString()}`).digest('hex').slice(0, 32);
  const status = String(firstValue(row?.status?.type, row?.status, row?.state, '')).toLowerCase();
  return { key, sport, participants, competition, broadcaster, start, status };
}

function sportLabel(sport) {
  return ({ football: '⚽ FOOTBALL', basketball: '🏀 BASKETBALL', cricket: '🏏 CRICKET', tennis: '🎾 TENNIS' })[sport] || String(sport).toUpperCase();
}

function dateLabel(date) {
  return new Intl.DateTimeFormat('sw-TZ', {
    timeZone: ZONE, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  }).format(date);
}

function timeLabel(date) {
  return new Intl.DateTimeFormat('sw-TZ', {
    timeZone: ZONE, hour: '2-digit', minute: '2-digit', hour12: false
  }).format(date);
}

function dateKey(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function formatDigest(events, changedKeys = new Set()) {
  const ordered = [...events].sort((a, b) => a.start - b.start || a.sport.localeCompare(b.sport) || a.participants.localeCompare(b.participants));
  const visible = ordered.slice(0, MAX_MATCHES_PER_POST);
  const byDate = new Map();

  for (const event of visible) {
    const day = dateKey(event.start);
    if (!byDate.has(day)) byDate.set(day, { date: event.start, sports: new Map() });
    const dayGroup = byDate.get(day);
    if (!dayGroup.sports.has(event.sport)) dayGroup.sports.set(event.sport, new Map());
    const sportGroup = dayGroup.sports.get(event.sport);
    const competition = event.competition || 'Michezo mingine';
    if (!sportGroup.has(competition)) sportGroup.set(competition, []);
    sportGroup.get(competition).push(event);
  }

  const lines = ['⚽ *OSCAR — RATIBA YA MECHI NA MICHEZO*', '', 'Ratiba zote zimekusanywa kwenye post moja. Muda ni wa Tanzania (EAT).', ''];

  for (const [, dayGroup] of [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    lines.push(`📅 *${dateLabel(dayGroup.date).toUpperCase()}*`);
    for (const sport of SPORTS) {
      const competitions = dayGroup.sports.get(sport);
      if (!competitions) continue;
      lines.push('', sportLabel(sport));
      for (const [competition, matches] of [...competitions.entries()].sort(([a], [b]) => a.localeCompare(b))) {
        lines.push(`🏆 ${competition}`);
        for (const event of matches) {
          const marker = changedKeys.has(event.key) ? ' 🔄' : '';
          lines.push(`• ${timeLabel(event.start)} — ${event.participants}${marker}`);
          if (event.broadcaster) lines.push(`  📺 ${event.broadcaster}`);
        }
      }
    }
    lines.push('');
  }

  if (ordered.length > visible.length) {
    lines.push(`… na mechi/michezo mingine ${ordered.length - visible.length} ambazo hazikuingia kwenye ujumbe huu.`, '');
  }

  lines.push(`📺 Taarifa za huduma ya OSCAR/myTV: ${OSCAR_LINK}`, '', 'Chanzo cha ratiba: SportScore — https://sportscore.com');
  return lines.join('\n');
}

function trimDeliveries(sent) {
  return Object.fromEntries(Object.entries(sent).slice(-MAX_DELIVERIES));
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
    const errors = [];

    try {
      const state = await readState();
      const sent = state?.oscarSportsDeliveries && typeof state.oscarSportsDeliveries === 'object'
        ? state.oscarSportsDeliveries : {};
      const candidates = new Map();
      const allEvents = new Map();
      let successfulSports = 0;

      // Fetch every sport first. No WhatsApp post is sent from inside these loops.
      // This is what keeps a batch of fixtures together in one Channel message.
      for (const sport of SPORTS) {
        try {
          const rows = [];
          const checkedDates = [];
          for (let day = 0; day < 7; day++) {
            const date = new Date(Date.now() + day * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
            const url = new URL(API_BASE);
            url.searchParams.set('sport', sport);
            url.searchParams.set('date', date);
            url.searchParams.set('status', 'upcoming');
            url.searchParams.set('src', 'maker-bot');
            const response = await fetch(url, {
              headers: { 'User-Agent': 'MAKER-BOT-Oscar-AutoPost/1.3', 'Accept': 'application/json' },
              signal: AbortSignal.timeout(12000)
            });
            if (!response.ok) throw new Error(`SportScore ${sport} ${date}: HTTP ${response.status}`);
            rows.push(...eventRows(await response.json()));
            checkedDates.push(date);
          }

          successfulSports++;
          runtime.apiBySport[sport] = {
            ok: true, checkedAt: new Date().toISOString(), rowsReceived: rows.length,
            datesChecked: checkedDates, error: null
          };

          for (const raw of rows) {
            const event = normalizeEvent(raw, sport);
            if (!event || event.start.getTime() < Date.now() - 60 * 60 * 1000) continue;
            if (/finished|ended|cancelled|postponed|complete|abandoned/.test(event.status)) continue;
            allEvents.set(event.key, event);
            const fingerprint = crypto.createHash('sha256')
              .update(`${event.participants}|${event.competition}|${event.start.toISOString()}|${event.broadcaster}`)
              .digest('hex');
            const previous = sent[event.key];
            if (previous?.fingerprint === fingerprint && ['reserved', 'unknown'].includes(previous.status)) continue;
            // Legacy per-match posts have no digestSent flag: include them once in the first grouped digest.
            if (previous?.fingerprint === fingerprint && previous.status === 'sent' && previous.digestSent === true) continue;
            candidates.set(event.key, {
              ...event, fingerprint,
              changed: Boolean(previous?.fingerprint && previous.fingerprint !== fingerprint)
            });
          }
        } catch (error) {
          const message = String(error?.message || error).slice(0, 220);
          runtime.apiBySport[sport] = { ok: false, checkedAt: new Date().toISOString(), rowsReceived: 0, error: message };
          errors.push(message);
          console.error('[OSCAR SPORTS AUTO-POST] ' + sport + ' check failed:', message);
        }
      }

      runtime.matchesFound = allEvents.size;
      if (successfulSports !== SPORTS.length) {
        errors.push('OSCAR digest imesubiri: si michezo yote minne iliyopatikana kwa mafanikio; hakuna post ya sehemu iliyotumwa.');
      } else if (candidates.size) {
        const events = [...candidates.values()];
        const changedKeys = new Set(events.filter(event => event.changed).map(event => event.key));
        const digest = formatDigest(events, changedKeys);
        const reservedAt = new Date().toISOString();

        // Reserve every fixture together before sending one combined WhatsApp post.
        for (const event of events) {
          sent[event.key] = {
            fingerprint: event.fingerprint, status: 'reserved', reservedAt,
            participants: event.participants, sport: event.sport
          };
        }
        await writeState({ ...state, oscarSportsDeliveries: trimDeliveries(sent) });

        try {
          const result = await sock.sendMessage(channelJid, { text: digest });
          const sentAt = new Date().toISOString();
          for (const event of events) {
            sent[event.key] = {
              fingerprint: event.fingerprint, status: 'sent', sentAt,
              whatsappMessageId: result?.key?.id || null, digestSent: true,
              participants: event.participants, sport: event.sport
            };
          }
          runtime.postsSent++;
          runtime.lastPostAt = sentAt;
          runtime.lastPostMatch = `${events.length} mechi/michezo kwenye post moja`;
        } catch (sendError) {
          const failedAt = new Date().toISOString();
          for (const event of events) {
            sent[event.key] = {
              fingerprint: event.fingerprint, status: 'unknown', failedAt,
              error: String(sendError?.message || sendError).slice(0, 220),
              participants: event.participants, sport: event.sport
            };
          }
          errors.push(`digest send: ${String(sendError?.message || sendError).slice(0, 180)}`);
        }
        await writeState({ ...state, oscarSportsDeliveries: trimDeliveries(sent) });
      }

      if (successfulSports === SPORTS.length) runtime.lastSuccessAt = new Date().toISOString();
      runtime.lastError = errors.length ? errors.join(' | ').slice(0, 400) : null;
      runtime.lastErrorAt = errors.length ? new Date().toISOString() : null;
    } catch (error) {
      runtime.lastError = String(error?.message || error).slice(0, 400);
      runtime.lastErrorAt = new Date().toISOString();
      console.error('[OSCAR SPORTS AUTO-POST] Check failed:', runtime.lastError);
    } finally {
      busy = false;
    }
  };

  timer = setInterval(run, POLL_MS);
  timer.unref?.();
  run().catch(error => {
    runtime.lastError = String(error?.message || error).slice(0, 400);
    runtime.lastErrorAt = new Date().toISOString();
  });
  console.log('[OSCAR SPORTS AUTO-POST] Started; collecting football, basketball, cricket and tennis into one combined post every 15 minutes (Africa/Dar_es_Salaam).');
}

export function stopOscarSportsAutoPost() {
  if (timer) clearInterval(timer);
  timer = null;
  runtime.running = false;
}
