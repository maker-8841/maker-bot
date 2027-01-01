const sessions = new Map();
const TTL = 5 * 60 * 1000;

const categories = [
  '👥 Kusimamia group',
  '💬 Ujumbe na settings za bot',
  '🛡️ Usalama na faragha',
  '🎬 Picha, video na stickers',
  '⬇️ Kupakua vitu mtandaoni',
  '🤖 AI na majibu ya moja kwa moja',
  '❓ Sijui / jambo lingine'
];

const categoryHints = [
  ['group', 'admin', 'member', 'mtu', 'watu', 'kick', 'ongeza', 'toa mtu'],
  ['ujumbe', 'message', 'welcome', 'karibu', 'goodbye', 'prefix', 'setting', 'settings', 'auto reply', 'reply'],
  ['usalama', 'link', 'privacy', 'faragha', 'block', 'ban', 'delete', 'view once', 'call'],
  ['picha', 'video', 'sticker', 'image', 'photo', 'edit', 'gif'],
  ['download', 'pakua', 'muziki', 'music', 'youtube', 'tiktok', 'instagram', 'facebook'],
  ['ai', 'akili', 'chatgpt', 'gemini', 'jibu', 'automatic', 'moja kwa moja']
];

const suggestions = [
  { re: /welcome|karibu|jiung|join|ingia/, cmd: 'setwelcome', example: '.setwelcome Karibu kwenye group letu!' },
  { re: /goodbye|ondok|leave|kwaheri/, cmd: 'setgoodbye', example: '.setgoodbye Kwaheri, tutakukumbuka!' },
  { re: /toa|ondoa|kick|fukuza|remove.*mtu/, cmd: 'remove', example: '.remove @mtu (mtaje mtu)' },
  { re: /ongeza.*mtu|add.*member|invite/, cmd: 'add', example: '.add 255XXXXXXXXX' },
  { re: /admin.*kuwa|fanya.*admin|promote/, cmd: 'promote', example: '.promote @mtu' },
  { re: /link.*group|kiungo.*group|invite.*link/, cmd: 'link', example: '.link' },
  { re: /zuia.*link|block.*link|antlink/, cmd: 'antilinkgc', example: '.antilinkgc on' },
  { re: /mute|nyamaz|funga.*group|close.*group/, cmd: 'close', example: '.close' },
  { re: /fungua.*group|unmute|ruhusu.*kuandika/, cmd: 'open', example: '.open' },
  { re: /prefix/, cmd: 'prefix', example: '.prefix !' },
  { re: /menu|command|amri/, cmd: 'menu', example: '.menu' },
  { re: /sticker|bandika/, cmd: 'sticker', example: 'Tuma picha ikiwa na caption .sticker' },
  { re: /youtube|muziki|music|wimbo|song/, cmd: 'play', example: '.play jina la wimbo' },
  { re: /tiktok/, cmd: 'tikdl', example: '.tikdl link' },
  { re: /instagram|insta/, cmd: 'igdl', example: '.igdl link' },
  { re: /facebook/, cmd: 'fbdl', example: '.fbdl link' },
  { re: /auto.?reply|jibu.*moja kwa moja|chatbot/, cmd: 'chatbotpm', example: '.chatbotpm on' },
  { re: /ai|chatgpt|gemini|uliza.*swali/, cmd: 'gpt', example: '.gpt swali lako' },
  { re: /block.*mtu|zuia.*mtu/, cmd: 'block', example: '.block @mtu' },
  { re: /unblock|ruhusu.*mtu/, cmd: 'unblock', example: '.unblock @mtu' },
  { re: /delete|futa.*ujumbe|ondoa.*ujumbe/, cmd: 'del', example: 'Jibu ujumbe husika kwa .del' },
  { re: /translate|tafsiri/, cmd: 'tr', example: '.tr en Habari' }
];

export function startMakerGuide(m) {
  const key = String(m.sender || m.chat || '');
  sessions.set(key, { step: 'category', createdAt: Date.now() });
  return `👋 *MAKER-BOT — MSAIDIZI WA MATUMIZI*\n\nUsihitaji kujua command. Niambie unataka kufanya nini.\n\n${categories.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\nJibu kwa namba au eleza unachotaka.`;
}

export async function handleMakerGuideReply(client, m, body, commands, prefix = '.') {
  const key = String(m.sender || m.chat || '');
  const session = sessions.get(key);
  if (!session) return false;
  if (Date.now() - session.createdAt > TTL) {
    sessions.delete(key);
    return false;
  }

  const text = String(body || '').trim();
  if (!text) return false;
  if (/^(cancel|futa|acha|stop|sitaki)$/i.test(text)) {
    sessions.delete(key);
    await client.sendMessage(m.chat, { text: 'Sawa, msaada umesitishwa. Ukiuhitaji tena tuma .msaada' });
    return true;
  }
  if (/^[.!/#]/.test(text)) {
    sessions.delete(key);
    return false;
  }

  if (session.step === 'category') {
    const n = Number(text);
    let category = Number.isInteger(n) && n >= 1 && n <= 7 ? n - 1 : -1;
    if (category < 0) {
      const lower = text.toLowerCase();
      category = categoryHints.findIndex(words => words.some(word => lower.includes(word)));
      if (category < 0) category = 6;
    }
    session.category = category;
    session.step = 'details';
    session.createdAt = Date.now();
    await client.sendMessage(m.chat, {
      text: `Sawa, nimekuelewa: *${categories[category]}*\n\nSasa nieleze kwa maneno yako unataka bot ifanye nini? Mfano: “Nataka bot iwakaribishe watu wanaojiunga group.”\n\nAndika *acha* kusitisha msaada.`
    });
    return true;
  }

  const lower = text.toLowerCase();
  const match = suggestions.find(item => item.re.test(lower) && typeof commands?.[item.cmd] === 'function');
  if (match) {
    sessions.delete(key);
    await client.sendMessage(m.chat, {
      text: `✅ *Nimepata unachohitaji.*\n\nCommand inayofaa: *${prefix}${match.cmd}*\nMfano wa matumizi: ${match.example}\n\nTumia command hiyo kwenye chat husika. Kama inahitaji ruhusa ya admin, hakikisha bot na wewe mna ruhusa zinazohitajika.\n\nUkipata error, nitumie ujumbe wa error nikuelekeze.`
    });
    return true;
  }

  sessions.delete(key);
  await client.sendMessage(m.chat, {
    text: `Asante kwa maelezo. Sijaweza kuchagua command kwa uhakika, sitaki kukupa command isiyo sahihi.\n\nTuma *.menu* kuona commands zote, au anza tena kwa *.msaada* na uchague kundi linalokaribia unachotaka.\n\nUnaweza pia kueleza tatizo kwa maneno mengine.`
  });
  return true;
}
