import { getCommandCategories } from '../../lib/menuCommands.js';
import { getSettings } from '../../lib/fastSettings.js';
import { getDeviceMode } from '../../lib/deviceMode.js';
import { ButtonV2 } from '@whiskeysockets/baileys';
import { getTanzaniaGreeting, getTanzaniaTime } from '../../lib/timeGreeting.js';
import { getBotBrandImage } from '../../lib/botBranding.js';

export default {
  name: 'fullmenu',
  aliases: ['allmenu', 'commandslist', 'allcommands', 'fullcmds', 'fcmds', 'fm'],
  description: 'Displays the full bot command menu by category',
  run: async (context) => {
    const { client, m, totalCommands, mode, pict } = context;
    const botImage = await getBotBrandImage(pict);
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
    const botname = 'MAKER-BOT';

    const settings = await getSettings();
    const effectivePrefix = settings.prefix || '';

    const categories = [
      { name: 'General', display: 'GEᑎEᖇᗩᒪMENU', emoji: '📜' },
      { name: 'Settings', display: 'SETTINGSMENU', emoji: '🛠️' },
      { name: 'Owner', display: 'OWNERMENU', emoji: '👑' },
      { name: 'Heroku', display: 'HEROKUMENU', emoji: '☁️' },
      { name: 'Privacy', display: 'PRIVACYMENU', emoji: '🔒' },
      { name: 'Group', display: 'GROUPMENU', emoji: '👥' },
      { name: 'AI', display: 'AIMENU', emoji: '🧠' },
      { name: 'Downloader', display: 'DOWNLOADMENU', emoji: '🎬' },
      { name: 'Editing', display: 'EDITING', emoji: '✂️' },
      { name: 'Logos', display: 'LOGOMENU', emoji: '🎨' },
      { name: 'Anime', display: 'ANIMEMENU', emoji: '🎌' },
      { name: 'NSFW', display: '+18MENU', emoji: '🔞' },
      { name: 'Tools', display: 'UTILSMENU', emoji: '🔧' },
      { name: 'Reactions', display: 'REACTIONSMENU', emoji: '🎭' },
      { name: 'Coding', display: 'CODINGMENU', emoji: '💻' },
      { name: 'Search', display: 'SEARCHMENU', emoji: '🔍' },
      { name: 'Games', display: 'GAMESMENU', emoji: '🎮' },
      { name: 'Sports', display: 'SPORTSMENU', emoji: '⚽' },
      { name: 'Other', display: 'OTHER', emoji: '📦' },
      { name: 'Dev', display: 'DEVMENU', emoji: '🧑‍💻' }
    ];

    const getGreeting = getTanzaniaGreeting;
    const getCurrentTimeInNairobi = getTanzaniaTime;

    const toFancyFont = (text, isUpperCase = false) => {
      const fonts = {
        'A': '𝘼', 'B': '𝘽', 'C': '𝘾', 'D': '𝙿', 'E': '𝙀', 'F': '𝙁', 'G': '𝙂', 'H': '𝙃', 'I': '𝙄', 'J': '𝙅', 'K': '𝙆', 'L': '𝙇', 'M': '𝙈',
        'N': '𝙉', 'O': '𝙊', 'P': '𝙋', 'Q': '𝙌', 'R': '𝙍', 'S': '𝙎', 'T': '𝙏', 'U': '𝙐', 'V': '𝙑', 'W': '𝙒', 'X': '𝙓', 'Y': '𝙔', 'Z': '𝙕',
        'a': '𝙖', 'b': '𝙗', 'c': '𝙘', 'd': '𝙙', 'e': '𝙚', 'f': '𝙛', 'g': '𝙜', 'h': '𝙝', 'i': '𝙞', 'j': '𝙟', 'k': '𝙠', 'l': '𝙡', 'm': '𝙢',
        'n': '𝙣', 'o': '𝙤', 'p': '𝙥', 'q': '𝙦', 'r': '𝙧', 's': '𝙨', 't': '𝙩', 'u': '𝙪', 'v': '𝙫', 'w': '𝙬', 'x': '𝙭', 'y': '𝙮', 'z': '𝙯'
      };
      return (isUpperCase ? text.toUpperCase() : text.toLowerCase())
        .split('')
        .map(char => fonts[char] || char)
        .join('');
    };

    let menuText = `╭─❏ 「 Fᴜʟʟ Mᴇɴᴜ」
│ ${getGreeting()}, @${m.sender.split('@')[0].split(':')[0]}
│
│ Bot: ${botname}
│ Total Commands: ${totalCommands}
│ Time: ${getCurrentTimeInNairobi()}
│ Prefix: ${effectivePrefix || 'None'}
│ Mode: ${mode}
│ Library: Baileys
╰───────────────

`;

    const registered = await getCommandCategories();
    const registeredByCategory = new Map((registered.categories || []).map(item => [item.name, item.commands || []]));

    for (const category of categories) {
      const commandNames = registeredByCategory.get(category.name.toUpperCase()) || [];
      if (commandNames.length === 0) continue;
      menuText += `╭─❏ 「 ${category.display}」
`;
      for (const commandName of commandNames) {
        menuText += `│ *${toFancyFont(commandName)}*
`;
      }
      menuText += `╰───────────────

`;
    }

    menuText += `> © Powered by Maker Tech • Tanzania 🇹🇿`;

    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
    try {
      if (botImage && Buffer.isBuffer(botImage) && botImage.length) {
        await client.sendMessage(m.chat, {
          image: botImage,
          caption: menuText,
          contextInfo: { mentionedJid: [m.sender] }
        });
      } else {
        await client.sendMessage(m.chat, {
          text: menuText,
          contextInfo: { mentionedJid: [m.sender] }
        });
      }
    } catch (imageError) {
      console.log('[FULLMENU] Image send failed; using text fallback:', imageError?.message || imageError);
      await client.sendMessage(m.chat, {
        text: menuText,
        contextInfo: { mentionedJid: [m.sender] }
      });
    }

    const device = await getDeviceMode();

    if (device === 'ios') {
      await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
      return;
    }

    try {
      const btnV2 = new ButtonV2(client);
      btnV2.setBody(`╭─❏ 「 Quick Nav」
│ Tap a category to jump to it
╰───────────────`)
        .setFooter('> © Powered by Maker Tech')
        .addButton('📜 General', `${effectivePrefix}generalmenu`)
        .addButton('🛠️ Settings', `${effectivePrefix}settingsmenu`)
        .addButton('👥 Groups', `${effectivePrefix}groupmenu`);
      await btnV2.send(m.chat, { userJid: client.user?.id || '', mentions: [m.sender] });
      await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
    } catch {
      await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
    }
  }
};
