import { DateTime } from 'luxon';
import { getSettings, updateSetting } from '../database/config.js';
import { groqChat } from './groqChat.js';

const ZONE = 'Africa/Dar_es_Salaam';
const STATE_KEY = 'lipa_supervisor_vodacom_autopost_state';
const CHANNEL_JID = process.env.LIPA_SUPERVISOR_CHANNEL_JID || '120363423942888463@newsletter';
const CHECK_MS = 60 * 1000;
const DEFAULT_INTERVAL_MINUTES = 360;
const TOPICS = [
  'Andika ujumbe wa asubuhi wa kuwahamasisha mawakala kuweka lengo mahsusi la mauzo ya siku na kulifuatilia kwa nidhamu.',
  'Fundisha mbinu za kuwafuatilia wateja waliowahi kuonyesha nia ya kupata Lipa Namba, kwa heshima bila kuwasumbua.',
  'Eleza jinsi ya kuzungumza na mfanyabiashara kwa kuanzia na changamoto zake na kumweleza faida za huduma kwa usahihi bila ahadi zisizothibitishwa.',
  'Toa mbinu za kujenga uaminifu kwa mteja: kusikiliza, kujibu maswali kwa ukweli, kufuatilia na kutimiza ahadi.',
  'Andika somo la nidhamu ya field: kupanga muda, kutembelea wateja, kuweka kumbukumbu na kupima matokeo ya siku.',
  'Toa hamasa kwa wakala anayekutana na majibu ya hapana; msaidie kujifunza, kuboresha mawasiliano na kuendelea kwa heshima.',
  'Andika hekima ya maisha kuhusu subira, shukrani, kusamehe, kufanya maamuzi kwa utulivu na kutokata tamaa.',
  'Eleza kwa lugha rahisi umuhimu wa usalama wa miamala na faragha; usiombe PIN, OTP au taarifa za siri.',
  'Toa somo la huduma bora kwa wateja baada ya usajili: kuwa msikivu, kuelekeza kwenye taarifa rasmi na kutotoa maelekezo ya kubuni.',
  'Andika ujumbe wa kuanza wiki au siku mpya wenye kauli mbiu ya bidii, uadilifu, malengo na hatua ndogo zinazoleta mafanikio.'
];

let timer = null;
let busy = false;
let activeSocket = null;
let configuredIntervalMinutes = null;

function intervalMinutes() {
  const value = Number(configuredIntervalMinutes || process.env.LIPA_SUPERVISOR_AUTOPOST_INTERVAL_MINUTES || DEFAULT_INTERVAL_MINUTES);
  return Number.isInteger(value) && value >= 240 && value <= 10080 ? value : DEFAULT_INTERVAL_MINUTES;
}

async function readState() {
  const settings = await getSettings();
  const state = settings?.[STATE_KEY];
  if (Number.isInteger(state?.intervalMinutes) && state.intervalMinutes >= 240 && state.intervalMinutes <= 10080) configuredIntervalMinutes = state.intervalMinutes;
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
  const currentState = await readState();
  if (currentState.enabled === false) return;
  busy = true;
  try {
    const now = DateTime.now().setZone(ZONE);
    const interval = intervalMinutes();
    const state = await readState();
    const firstPostPending = !state.firstPostSentAt && !state.lastPostedAt;
    const retryAfter = Date.parse(state.firstPostRetryAfter || '');
    const lastAttempt = Date.parse(state.lastAttemptAt || '');
    if (firstPostPending && Number.isFinite(retryAfter) && now.toMillis() < retryAfter) return;
    if (!firstPostPending && (!Number.isFinite(lastAttempt) || now.toMillis() - lastAttempt < interval * 60 * 1000)) return;

    const topicIndex = Number.isInteger(state.topicIndex) && state.topicIndex >= 0
      ? state.topicIndex % TOPICS.length : 0;
    state.lastAttemptAt = now.toISO();
    state.lastError = null;
    await saveState(state);

    const generationRequest = {
      messages: [
        {
          role: 'system',
          content: [
            'Wewe ni mwandishi na mkufunzi wa mauzo, field work, huduma kwa wateja na hamasa kwa WhatsApp Channel ya LIPA SUPERVISOR VODACOM.',
            'Andika kwa Kiswahili sanifu cha Tanzania, chenye nguvu, urafiki, ufasaha na kinachowapa mawakala hamasa ya kuchukua hatua.',
            'Mtindo ufanane na post za mfano za mtumiaji: kichwa cha kuvutia, salamu inapofaa, maelezo ya moja kwa moja, vidokezo 2 hadi 4 vilivyo na namba, hekima ya siku au somo la maisha, kisha hitimisho lenye kauli mbiu na emoji chache.',
            'Changanya mada kwa mzunguko: mbinu za kutafuta na kufuatilia wateja, kuweka malengo ya mauzo, mazungumzo ya field, kueleza thamani ya Lipa Namba, huduma bora kwa wateja, usalama wa miamala, uadilifu, nidhamu, subira na hekima ya maisha.',
            'Post iwe na maudhui halisi na hatua zinazotekelezeka; usiandike hamasa tupu kila siku. Badilisha vichwa, mifano, muundo na kauli za mwisho ili kuepuka marudio.',
            'Usibuni ada, viwango, namba za msaada, muda wa usindikaji, masharti, menyu, hatua rasmi au ahadi za Vodacom. Usiahidi kwamba mteja atapata faida fulani au huduma itafanya jambo ambalo halijathibitishwa.',
            'Usidai kuwa wewe ni mwakilishi rasmi wa Vodacom. Usimwombe mtu atume PIN, OTP au taarifa za siri.',
            'Usitumie mada za michezo, OSCAR, MAKER-BOT au matangazo yasiyohusiana.',
            'Ujumbe uwe post MOJA iliyokamilika, yenye kichwa, vidokezo vinavyoeleweka na hitimisho kamili. Usiache sentensi, namba au orodha ikiwa haijakamilika. Rudisha post pekee.'
          ].join(' ')
        },
        { role: 'user', content: TOPICS[topicIndex] + ' Andika post moja yenye mfano wa kawaida pale inapofaa, bila kubuni taratibu rasmi. Hakikisha hitimisho limekamilika.' }
      ],
      temperature: 0.72
    };
    let generated = await groqChat({ ...generationRequest, max_tokens: 900 });
    if (generated?.data?.choices?.[0]?.finish_reason === 'length') {
      console.warn('[LIPA SUPERVISOR AUTO-POST] AI imefikia kikomo cha token; inaomba jibu kamili tena.');
      generated = await groqChat({ ...generationRequest, max_tokens: 1400 });
    }
    if (generated?.data?.choices?.[0]?.finish_reason === 'length') {
      throw new Error('AI imefikia kikomo cha urefu tena; ujumbe haujatumwa ili kuepuka kutuma post iliyokatika.');
    }

    const text = String(generated?.reply || '').trim();
    if (text.length < 80 || text.length > 5000) throw new Error('AI imerudisha ujumbe usio na urefu unaokubalika.');
    const result = await sock.sendMessage(CHANNEL_JID, { text });
    state.topicIndex = (topicIndex + 1) % TOPICS.length;
    state.lastPostedAt = DateTime.now().setZone(ZONE).toISO();
    if (firstPostPending) {
      state.firstPostSentAt = state.lastPostedAt;
      state.firstPostRetryAfter = null;
    }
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
      if (!state.firstPostSentAt && !state.lastPostedAt) {
        state.firstPostRetryAfter = DateTime.now().setZone(ZONE).plus({ minutes: 5 }).toISO();
      }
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
  run();
  timer = setInterval(run, CHECK_MS);
  timer.unref?.();
  console.log('[LIPA SUPERVISOR AUTO-POST] Imewashwa kwa channel ' + CHANNEL_JID + '; interval=' + intervalMinutes() + ' minutes. Post ya ufunguzi itatumwa mara moja baada ya deployment, mara moja tu.');
}

export async function getLipaAutoPostStatus() {
  const state = await readState();
  return { enabled: state.enabled !== false, intervalMinutes: intervalMinutes(), lastPostedAt: state.lastPostedAt || null, lastError: state.lastError || null, channelJid: CHANNEL_JID };
}

export async function setLipaAutoPostInterval(minutes) {
  if (!Number.isInteger(minutes) || minutes < 240 || minutes > 10080) throw new Error('Muda lazima iwe dakika 240 hadi 10080.');
  configuredIntervalMinutes = minutes;
  const state = await readState();
  state.intervalMinutes = minutes;
  await saveState(state);
  return minutes;
}

export async function setLipaAutoPostEnabled(enabled) {
  const state = await readState();
  state.enabled = Boolean(enabled);
  await saveState(state);
  return state.enabled;
}

export function stopLipaSupervisorAutoPost() {
  if (timer) clearInterval(timer);
  timer = null;
  activeSocket = null;
}
