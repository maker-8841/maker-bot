import { DateTime } from 'luxon';
import { getSettings, updateSetting } from '../database/config.js';
import { groqChat } from './groqChat.js';

const ZONE = 'Africa/Dar_es_Salaam';
const STATE_KEY = 'lipa_supervisor_vodacom_autopost_state';
const CHANNEL_JID = process.env.LIPA_SUPERVISOR_CHANNEL_JID || '120363423942888463@newsletter';
const CHECK_MS = 60 * 1000;
const DEFAULT_INTERVAL_MINUTES = 360;
const TOPICS = [
  'Eleza kwa lugha rahisi dhana ya Lipa kwa M-Pesa na umuhimu wa kuelewa huduma kabla ya kumwelekeza mteja.',
  'Toa elimu ya maandalizi ya kufanya muamala kwa umakini na kuthibitisha taarifa kabla ya kuendelea.',
  'Eleza namna ya kumpokea na kumsikiliza mteja mwenye changamoto bila kumlaumu au kumpa ahadi zisizothibitishwa.',
  'Toa maarifa ya msingi ya kutunza kumbukumbu za biashara na kufuatilia miamala kwa uwajibikaji.',
  'Eleza umuhimu wa faragha, kutunza PIN na kutoshirikisha taarifa nyeti za akaunti.',
  'Toa ushauri wa kuboresha huduma kwa wateja: lugha nzuri, subira, usahihi na ufuatiliaji.',
  'Andika somo fupi kuhusu uaminifu, nidhamu na uwazi katika biashara ya huduma za kifedha.',
  'Eleza hatua salama za jumla pale muamala unapokuwa na utata: hifadhi kumbukumbu na tumia njia rasmi za msaada za Vodacom bila kubuni namba au taratibu.'
];

let timer = null;
let busy = false;
let activeSocket = null;

function intervalMinutes() {
  const value = Number(process.env.LIPA_SUPERVISOR_AUTOPOST_INTERVAL_MINUTES || DEFAULT_INTERVAL_MINUTES);
  return Number.isInteger(value) && value >= 240 && value <= 10080 ? value : DEFAULT_INTERVAL_MINUTES;
}

async function readState() {
  const settings = await getSettings();
  const state = settings?.[STATE_KEY];
  return state && typeof state === 'object' && !Array.isArray(state)
    ? state
    : { version: 1, topicIndex: 0, deliveries: {} };
}

async function saveState(state) {
  await updateSetting(STATE_KEY, state);
}

function isReady(sock) {
  return Boolean(sock?.user?.id && (sock?.ws?.isOpen === true || sock?.ws?.readyState === 1));
}

async function publishOne(sock) {
  if (busy || !isReady(sock)) return;
  busy = true;
  try {
    const now = DateTime.now().setZone(ZONE);
    const interval = intervalMinutes();
    const state = await readState();
    const lastAttempt = Date.parse(state.lastAttemptAt || '');
    if (!Number.isFinite(lastAttempt)) {
      // Start the first interval clock without publishing immediately on deploy.
      state.lastAttemptAt = now.toISO();
      await saveState(state);
      return;
    }
    if (now.toMillis() - lastAttempt < interval * 60 * 1000) return;

    const topicIndex = Number.isInteger(state.topicIndex) && state.topicIndex >= 0
      ? state.topicIndex % TOPICS.length : 0;
    state.lastAttemptAt = now.toISO();
    state.lastError = null;
    await saveState(state);

    const generated = await groqChat({
      messages: [
        {
          role: 'system',
          content: [
            'Wewe ni mhariri wa elimu ya biashara na huduma kwa wateja kwa WhatsApp Channel ya LIPA SUPERVISOR VODACOM.',
            'Andika kwa Kiswahili sanifu, rahisi, chenye heshima na kinachoeleweka Tanzania.',
            'Tengeneza ujumbe MMOJA tu wenye kichwa kifupi, maelezo yenye thamani na hitimisho au ushauri wa vitendo.',
            'Mada ni elimu ya jumla kuhusu Lipa kwa M-Pesa, uendeshaji wa huduma, huduma kwa wateja, usalama wa miamala, nidhamu, uaminifu na hekima ya biashara.',
            'Usibuni ada, viwango, namba za msaada, muda wa usindikaji, masharti, menyu, hatua rasmi au ahadi za Vodacom.',
            'Usidai kuwa wewe ni mwakilishi rasmi wa Vodacom. Usimwombe mtu atume PIN, OTP au taarifa za siri.',
            'Epuka kurudia ujumbe uliopita, usitumie mada za michezo, OSCAR, MAKER-BOT au matangazo yasiyohusiana.',
            'Ujumbe uwe na urefu wa wastani, tayari kutumwa kama post moja. Rudisha post pekee.'
          ].join(' ')
        },
        { role: 'user', content: TOPICS[topicIndex] + ' Andika post moja yenye mfano wa kawaida pale inapofaa, bila kubuni taratibu rasmi.' }
      ],
      temperature: 0.72,
      max_tokens: 420
    });

    const text = String(generated?.reply || '').trim();
    if (text.length < 80 || text.length > 5000) throw new Error('AI imerudisha ujumbe usio na urefu unaokubalika.');
    const result = await sock.sendMessage(CHANNEL_JID, { text });
    state.topicIndex = (topicIndex + 1) % TOPICS.length;
    state.lastPostedAt = DateTime.now().setZone(ZONE).toISO();
    state.lastMessageId = result?.key?.id || null;
    state.lastPostPreview = text.slice(0, 500);
    state.deliveries ||= {};
    state.deliveries[state.lastPostedAt] = {
      status: 'sent',
      topicIndex,
      messageId: result?.key?.id || null,
      preview: text.slice(0, 500)
    };
    state.deliveries = Object.fromEntries(Object.entries(state.deliveries).slice(-100));
    await saveState(state);
    console.log('[LIPA SUPERVISOR AUTO-POST] Post moja imetumwa kwenye channel maalumu.');
  } catch (error) {
    try {
      const state = await readState();
      state.lastError = String(error?.message || error).slice(0, 400);
      state.lastErrorAt = DateTime.now().setZone(ZONE).toISO();
      await saveState(state);
    } catch {}
    console.error('[LIPA SUPERVISOR AUTO-POST] Imeshindikana:', error?.message || error);
  } finally {
    busy = false;
  }
}

export function startLipaSupervisorAutoPost(sock) {
  stopLipaSupervisorAutoPost();
  if (!CHANNEL_JID.endsWith('@newsletter') || !isReady(sock)) {
    console.warn('[LIPA SUPERVISOR AUTO-POST] Haijaanza: channel JID au WhatsApp connection si sahihi.');
    return;
  }
  activeSocket = sock;
  const run = () => {
    if (activeSocket === sock) publishOne(sock).catch(error =>
      console.error('[LIPA SUPERVISOR AUTO-POST] Scheduler error:', error?.message || error)
    );
  };
  timer = setInterval(run, CHECK_MS);
  timer.unref?.();
  console.log('[LIPA SUPERVISOR AUTO-POST] Imewashwa kwa channel ' + CHANNEL_JID + '; interval=' + intervalMinutes() + ' minutes. Post ya kwanza itasubiri interval, haitatumwa mara moja.');
}

export function stopLipaSupervisorAutoPost() {
  if (timer) clearInterval(timer);
  timer = null;
  activeSocket = null;
}
