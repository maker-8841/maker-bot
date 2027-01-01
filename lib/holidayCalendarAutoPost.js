import sharp from 'sharp';
import { DateTime } from 'luxon';
import { getSettings, updateSetting } from '../database/config.js';

const ZONE = 'Africa/Dar_es_Salaam';
const STATE_KEY = 'holiday_calendar_auto_post_state';
const CHECK_MS = 60 * 1000;
const BRANDS = [
  { id: 'maker-tech', name: 'MAKER-TECH', tagline: 'Innovation • Technology • Digital Solutions', colors: ['#07172e', '#0877b9', '#42d6ff'] },
  { id: 'makosc-technologies', name: 'MAKOSC TECHNOLOGIES', tagline: 'Digital Services • Smart Solutions', colors: ['#21113b', '#8b3bd1', '#ffbd59'] }
];

// Recurring Gregorian dates. Lunar dates (Eid) are deliberately excluded until
// the local moon-sighting date is confirmed for that year.
const FIXED_EVENTS = [
  ['01-01', 'New Year', 'Mwaka Mpya'],
  ['02-14', "Valentine's Day", 'Siku ya Wapendanao'],
  ['03-08', "International Women's Day", 'Siku ya Wanawake Duniani'],
  ['03-15', 'World Consumer Rights Day', 'Siku ya Haki za Mtumiaji'],
  ['04-07', 'World Health Day', 'Siku ya Afya Duniani'],
  ['04-22', 'Earth Day', 'Siku ya Dunia'],
  ['04-26', 'Union Day (Tanzania)', 'Siku ya Muungano wa Tanzania'],
  ['05-01', 'Labour Day', 'Siku ya Wafanyakazi'],
  ['05-25', 'Africa Day', 'Siku ya Afrika'],
  ['06-05', 'World Environment Day', 'Siku ya Mazingira Duniani'],
  ['06-16', 'International Day of the African Child', 'Siku ya Mtoto wa Afrika'],
  ['07-07', 'Saba Saba (Tanzania)', 'Siku ya Saba Saba'],
  ['08-08', 'Nane Nane (Tanzania)', 'Siku ya Nane Nane'],
  ['09-21', 'International Day of Peace', 'Siku ya Amani Duniani'],
  ['10-05', 'World Teachers’ Day', 'Siku ya Walimu Duniani'],
  ['10-24', 'United Nations Day', 'Siku ya Umoja wa Mataifa'],
  ['12-09', 'Independence Day (Tanzania)', 'Siku ya Uhuru wa Tanzania'],
  ['12-25', 'Christmas Day', 'Sikukuu ya Krismasi'],
  ['12-26', 'Boxing Day', 'Siku ya Boxing']
];

let timer = null;
let busy = false;

function eventsForDate(date) {
  const key = date.toFormat('MM-dd');
  return FIXED_EVENTS.filter(row => row[0] === key).map(row => ({
    id: row[0] + '-' + date.year,
    date: date.toISODate(),
    title: row[1],
    swahili: row[2]
  }));
}

function escapeXml(value) {
  return String(value).replace(/[<>&"']/g, ch => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[ch]);
}

async function makePoster(brand, event) {
  const title = escapeXml(event.title);
  const swahili = escapeXml(event.swahili);
  const brandName = escapeXml(brand.name);
  const tagline = escapeXml(brand.tagline);
  const dateLabel = DateTime.fromISO(event.date, { zone: ZONE }).setLocale('en').toFormat('dd LLLL yyyy');
  const svg = `<svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${brand.colors[0]}"/><stop offset="1" stop-color="${brand.colors[1]}"/></linearGradient><radialGradient id="glow"><stop stop-color="${brand.colors[2]}" stop-opacity=".55"/><stop offset="1" stop-color="${brand.colors[2]}" stop-opacity="0"/></radialGradient></defs>
  <rect width="1080" height="1080" fill="url(#bg)"/><circle cx="900" cy="180" r="430" fill="url(#glow)"/><circle cx="130" cy="980" r="360" fill="url(#glow)"/>
  <rect x="58" y="58" width="964" height="964" rx="42" fill="none" stroke="#ffffff" stroke-opacity=".24" stroke-width="3"/>
  <text x="540" y="190" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-size="42" font-weight="700" letter-spacing="4">${brandName}</text>
  <path d="M390 245h300" stroke="${brand.colors[2]}" stroke-width="8" stroke-linecap="round"/>
  <text x="540" y="420" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-size="66" font-weight="700">${title}</text>
  <text x="540" y="510" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-size="42">${swahili}</text>
  <text x="540" y="650" text-anchor="middle" fill="${brand.colors[2]}" font-family="Arial,sans-serif" font-size="38" font-weight="700">HAPPY CELEBRATION</text>
  <text x="540" y="730" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-size="32">${dateLabel}</text>
  <text x="540" y="900" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-size="26">${tagline}</text>
  <text x="540" y="960" text-anchor="middle" fill="#ffffff" fill-opacity=".72" font-family="Arial,sans-serif" font-size="22">Tunakutakia siku njema na yenye mafanikio</text>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

async function readState() {
  const settings = await getSettings();
  const state = settings?.[STATE_KEY];
  return state && typeof state === 'object' && !Array.isArray(state) ? state : { version: 1, deliveries: {} };
}

async function saveState(state) {
  await updateSetting(STATE_KEY, state);
}

async function checkAndPublish(sock, channelJid) {
  if (busy || !sock?.user?.id || !(sock?.ws?.isOpen === true || sock?.ws?.readyState === 1)) return;
  const now = DateTime.now().setZone(ZONE);
  if (now.hour < 9) return;
  const eventDate = now.plus({ days: 1 });
  const events = eventsForDate(eventDate);
  if (!events.length) return;
  busy = true;
  try {
    const state = await readState();
    if (!state.deliveries || typeof state.deliveries !== 'object') state.deliveries = {};
    for (const event of events) {
      for (const brand of BRANDS) {
        const deliveryKey = event.id + ':' + brand.id;
        const existing = state.deliveries[deliveryKey];
        if (existing?.status === 'sent' || existing?.status === 'reserved' || existing?.status === 'unknown') continue;
        // Reserve before sending. If the process dies during delivery, do not risk a duplicate.
        state.deliveries[deliveryKey] = { status: 'reserved', reservedAt: now.toISO(), event: event.title, brand: brand.name };
        await saveState(state);
        try {
          const image = await makePoster(brand, event);
          const caption = `✨ *${brand.name}*\n\n${event.swahili} — ${event.title}\nTunawatakia maandalizi mema ya siku hii maalumu.\n\n#${brand.id.replace(/-/g, '')} #${event.id.replace(/-/g, '')}`;
          const result = await sock.sendMessage(channelJid, { image, caption });
          state.deliveries[deliveryKey] = {
            status: 'sent', sentAt: DateTime.now().setZone(ZONE).toISO(),
            whatsappMessageId: result?.key?.id || null, event: event.title, brand: brand.name
          };
          await saveState(state);
          console.log(`[HOLIDAY CALENDAR] Sent ${brand.name} poster for ${event.title}.`);
        } catch (error) {
          state.deliveries[deliveryKey] = {
            status: 'unknown', failedAt: DateTime.now().setZone(ZONE).toISO(),
            error: String(error?.message || error).slice(0, 220), event: event.title, brand: brand.name
          };
          await saveState(state);
          console.error('[HOLIDAY CALENDAR] Delivery status unknown:', error?.message || error);
        }
      }
    }
    const entries = Object.entries(state.deliveries).slice(-300);
    state.deliveries = Object.fromEntries(entries);
    await saveState(state);
  } catch (error) {
    console.error('[HOLIDAY CALENDAR] Scheduler check failed:', error?.message || error);
  } finally {
    busy = false;
  }
}

export function startHolidayCalendarAutoPost({ sock, channelJid }) {
  stopHolidayCalendarAutoPost();
  if (!sock || !channelJid) return;
  console.log('[HOLIDAY CALENDAR] Enabled: two branded posters, one day before at 09:00 EAT.');
  timer = setInterval(() => checkAndPublish(sock, channelJid).catch(error =>
    console.error('[HOLIDAY CALENDAR] Tick failed:', error?.message || error)
  ), CHECK_MS);
  timer.unref?.();
  checkAndPublish(sock, channelJid).catch(() => {});
}

export function stopHolidayCalendarAutoPost() {
  if (timer) clearInterval(timer);
  timer = null;
}


/**
 * Owner-triggered one-time New Year campaign for the current EAT year.
 * Uses the same channel poster renderer and persistent duplicate guard.
 */
export async function publishHolidayPostNow({ sock, channelJid }) {
  if (!sock?.user?.id || !channelJid) throw new Error('WhatsApp haijaunganishwa au Channel JID haipo.');
  const now = DateTime.now().setZone(ZONE);
  const year = now.year;
  const event = {
    id: 'manual-new-year-' + year,
    date: now.toISODate(),
    title: 'New Year ' + year,
    swahili: 'Heri ya Mwaka Mpya ' + year
  };
  const state = await readState();
  if (!state.deliveries || typeof state.deliveries !== 'object') state.deliveries = {};
  const results = [];
  for (const brand of BRANDS) {
    const deliveryKey = event.id + ':' + brand.id;
    const existing = state.deliveries[deliveryKey];
    if (existing?.status === 'sent' || existing?.status === 'reserved' || existing?.status === 'unknown') {
      results.push({ brand: brand.name, status: existing.status });
      continue;
    }
    state.deliveries[deliveryKey] = { status: 'reserved', reservedAt: now.toISO(), event: event.title, brand: brand.name };
    await saveState(state);
    try {
      const image = await makePoster(brand, event);
      const caption = '✨ *' + brand.name + '*\\n\\n' + event.swahili + ' — ' + event.title + '\\nTunawatakia mwaka wenye afya, mafanikio na maendeleo.\\n\\n#' + brand.id.replace(/-/g, '') + ' #HappyNewYear' + year;
      const sent = await sock.sendMessage(channelJid, { image, caption });
      state.deliveries[deliveryKey] = {
        status: 'sent', sentAt: DateTime.now().setZone(ZONE).toISO(),
        whatsappMessageId: sent?.key?.id || null, event: event.title, brand: brand.name
      };
      await saveState(state);
      results.push({ brand: brand.name, status: 'sent', messageId: sent?.key?.id || null });
      console.log('[HOLIDAY CALENDAR] Manual send successful: ' + brand.name + ' / ' + event.title);
    } catch (error) {
      state.deliveries[deliveryKey] = {
        status: 'unknown', failedAt: DateTime.now().setZone(ZONE).toISO(),
        error: String(error?.message || error).slice(0, 220), event: event.title, brand: brand.name
      };
      await saveState(state);
      results.push({ brand: brand.name, status: 'unknown', error: String(error?.message || error).slice(0, 180) });
    }
  }
  return results;
}
