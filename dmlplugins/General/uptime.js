const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
    const { client, m, text, botname } = context;
    const fq = getFakeQuoted(m);
    if (text) {
      return client.sendMessage(m.chat, { text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • What's with the extra crap, ${m.pushName}?\n║  • Just say !uptime, dumbass.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot` }, { quoted: fq });
    }
    try {
      const formatUptime = (seconds) => {
        const days = Math.floor(seconds / (3600 * 24));
        const hours = Math.floor((seconds % (3600 * 24)) / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = Math.floor(seconds % 60);
        const daysDisplay = days > 0 ? `${days} ${days === 1 ? 'day' : 'days'}, ` : '';
        const hoursDisplay = hours > 0 ? `${hours} ${hours === 1 ? 'hour' : 'hours'}, ` : '';
        const minutesDisplay = minutes > 0 ? `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}, ` : '';
        const secsDisplay = secs > 0 ? `${secs} ${secs === 1 ? 'second' : 'seconds'}` : '';
        return (daysDisplay + hoursDisplay + minutesDisplay + secsDisplay).replace(/,\s*$/, '');
      };
      const uptimeText = formatUptime(process.uptime());
      const replyText = `╔═✦「 Maker-Bot 」✦═╗\n   ║  Uᴘᴛɪᴍᴇ \n║  • \n║  • *${botname} Uptime, Bitches*\n║  • \n║  • I've been awake for *${uptimeText}*,\n║  • running shit like a boss.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`;
      await client.sendMessage(m.chat, { text: replyText }, { quoted: fq });
    } catch (error) {
      console.error('Error in uptime command:', error);
      await client.sendMessage(m.chat, { text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  Eʀʀᴏʀ \n║  • \n║  • Something's fucked up with the\n║  • uptime check. Try again later, loser.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot` }, { quoted: fq });
    }
  };
  