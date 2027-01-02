import crypto from 'crypto';

const SPORTS = ['football', 'basketball', 'cricket', 'tennis'];
const API_BASE = 'https://sportscore.com/api/v1/fixtures/';
const OSCAR_LINK = 'https://reactoscar.dev';
const ZONE = 'Africa/Dar_es_Salaam';
const POLL_MS = 15 * 60 * 1000;
const MAX_DELIVERIES = 500;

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
  return ({ football: '⚽ Football', basketball: '🏀 Basketball', cricket: '🏏 Cricket', tennis: '🎾 Tennis' })[sport] || sport;
}

function formatBatchPost(events) {
  const sorted = [...events].sort((a, b) => a.event.start - b.event.start);
  const dateFormatter = new Intl.DateTimeFormat('sw-TZ', {
    timeZone: ZONE, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });
  const timeFormatter = new Intl.DateTimeFormat('sw-TZ', {
    timeZone: ZONE, hour: '2-digit', minute: '2-digit', hour12: false
  });
  const lines = [
    '📢 RATIBA YA MECHI NA MICHEZO',
    '',
    'Hizi hapa mechi zilizotangazwa na/au kufanyiwa marekebisho:'
  ];
  let currentDate = '';
  for (const item of sorted) {
    const { event, changed } = item;
    const dateLabel = dateFormatter.format(event.start);
    if (dateLabel !== currentDate) {
      currentDate = dateLabel;
      lines.push('', `📅 ${dateLabel.toUpperCase()}`);
    }
    lines.push(
      `${changed ? '🔄' : '🆕'} ${sportLabel(event.sport)}`,
      `• ${event.participants}`,
      `  ⏰ ${timeFormatter.format(event.start)} EAT`
    );
    if (event.competition) lines.push(`  🏆 ${event.competition}`);
    if (event.broadcaster) lines.push(`  📺 ${event.broadcaster}`);
  }
  lines.push('', `📺 Taarifa za huduma ya OSCAR/myTV: ${OSCAR_LINK}`, 'Chanzo cha ratiba: SportScore — https://sportscore.com');
  return lines.join('\\n');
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
    let successfulSports = 0;

    try {
      const state = await readState();
      const sent = state?.oscarSportsDeliveries && typeof state.oscarSportsDeliveries === 'object'
        ? state.oscarSportsDeliveries : {};
      const pendingPosts = new Map();

      for (const sport of SPORTS) {
        try {
          const rows = [];
          const checkedDates = [];
          // The matches widget is live/recent only. Query the fixtures endpoint
          // for the next seven UTC dates so scheduled matches are actually found.
          for (let day = 0; day < 7; day++) {
            const date = new Date(Date.now() + day * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
            const url = new URL(API_BASE);
            url.searchParams.set('sport', sport);
            url.searchParams.set('date', date);
            url.searchParams.set('status', 'upcoming');
            url.searchParams.set('src', 'maker-bot');
            const response = await fetch(url, {
              headers: { 'User-Agent': 'MAKER-BOT-Oscar-AutoPost/1.2', 'Accept': 'application/json' },
              signal: AbortSignal.timeout(12000)
            });
            if (!response.ok) throw new Error(`SportScore ${sport} ${date}: HTTP ${response.status}`);
            const payload = await response.json();
            rows.push(...eventRows(payload));
            checkedDates.push(date);
          }
          successfulSports++;
          runtime.apiBySport[sport] = {
            ok: true,
            checkedAt: new Date().toISOString(),
            rowsReceived: rows.length,
            datesChecked: checkedDates,
            error: null
          };

          for (const raw of rows) {
            const event = normalizeEvent(raw, sport);
            if (!event) continue;
            // Announce confirmed fixtures as soon as they appear in the source,
            // regardless of how far in the future the scheduled date is.
            if (event.start.getTime() < Date.now() - 60 * 60 * 1000) continue;
            if (/finished|ended|cancelled|postponed|complete|abandoned/.test(event.status)) continue;
            runtime.matchesFound++;

            const fingerprint = crypto.createHash('sha256')
              .update(`${event.participants}|${event.competition}|${event.start.toISOString()}|${event.broadcaster}`)
              .digest('hex');
            const previous = sent[event.key];
            if (previous?.fingerprint === fingerprint && ['sent', 'reserved', 'unknown'].includes(previous.status)) continue;
            const changed = Boolean(previous?.fingerprint && previous.fingerprint !== fingerprint);

            // Collect fixtures and send one combined WhatsApp message after all sports are checked.
            pendingPosts.set(event.key, { event, fingerprint, changed });
          }
        } catch (error) {
          const message = String(error?.message || error).slice(0, 220);
          runtime.apiBySport[sport] = { ok: false, checkedAt: new Date().toISOString(), rowsReceived: 0, error: message };
          errors.push(message);
          console.error('[OSCAR SPORTS AUTO-POST] ' + sport + ' check failed:', message);
        }
      }

      if (pendingPosts.size > 0) {
        const batch = [...pendingPosts.values()];
        const reservedAt = new Date().toISOString();
        for (const item of batch) {
          const { event, fingerprint } = item;
          sent[event.key] = {
            fingerprint, status: 'reserved', reservedAt,
            participants: event.participants, sport: event.sport
          };
        }
        await writeState({ ...state, oscarSportsDeliveries: trimDeliveries(sent) });

        try {
          const result = await sock.sendMessage(channelJid, { text: formatBatchPost(batch) });
          const sentAt = new Date().toISOString();
          const messageId = result?.key?.id || null;
          for (const item of batch) {
            const { event, fingerprint } = item;
            sent[event.key] = {
              fingerprint, status: 'sent', sentAt, whatsappMessageId: messageId,
              participants: event.participants, sport: event.sport
            };
          }
          runtime.postsSent++;
          runtime.lastPostAt = sentAt;
          runtime.lastPostMatch = `${batch.length} matches in one message`;
        } catch (sendError) {
          const failedAt = new Date().toISOString();
          const message = String(sendError?.message || sendError).slice(0, 220);
          for (const item of batch) {
            const { event, fingerprint } = item;
            sent[event.key] = {
              fingerprint, status: 'unknown', failedAt, error: message,
              participants: event.participants, sport: event.sport
            };
          }
          errors.push(`batch send: ${message.slice(0, 160)}`);
        }
        await writeState({ ...state, oscarSportsDeliveries: trimDeliveries(sent) });
      }

      if (successfulSports > 0) runtime.lastSuccessAt = new Date().toISOString();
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
  console.log('[OSCAR SPORTS AUTO-POST] Started; checking football, basketball, cricket and tennis every 15 minutes (Africa/Dar_es_Salaam).');
}

export function stopOscarSportsAutoPost() {
  if (timer) clearInterval(timer);
  timer = null;
  runtime.running = false;
}
