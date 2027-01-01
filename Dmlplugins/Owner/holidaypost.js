import { publishHolidayPostNow } from '../../lib/holidayCalendarAutoPost.js';

const CHANNEL_JID = '120363405329519857@newsletter';

function isConfiguredOwner(context) {
  const sender = String(context?.m?.sender || '').split('@')[0].split(':')[0].replace(/\\D/g, '').slice(-12);
  const owner = String(process.env.OWNER_NUMBER || '').replace(/\\D/g, '').slice(-12);
  return context?.isEnvOwner === true || (!!owner && !!sender && sender === owner);
}

export default {
  name: 'holidaypost',
  aliases: ['newyearpost'],
  description: 'Owner-only: tuma mabango ya Mwaka Mpya ya MAKER-TECH na MAKOSC TECHNOLOGIES kwenye Channel.',
  run: async (context) => {
    const { client, m } = context;
    if (!isConfiguredOwner(context)) return;
    const replyTo = m.isGroup ? m.sender : m.chat;
    await client.sendMessage(m.chat, { react: { text: '🖼️', key: m.reactKey || m.key } }).catch(() => {});
    try {
      const results = await publishHolidayPostNow({ sock: client, channelJid: CHANNEL_JID });
      const lines = [
        '🖼️ *MAKER-BOT — HOLIDAY POST*',
        '',
        ...results.map(item => (item.status === 'sent' ? '✅ ' : item.status === 'unknown' ? '⚠️ ' : '⏭️ ') + item.brand + ': ' + item.status),
        '',
        'Matangazo yanatumwa kwenye WhatsApp Channel iliyopo.'
      ];
      await client.sendMessage(replyTo, { text: lines.join('\\n') });
    } catch (error) {
      await client.sendMessage(replyTo, { text: '❌ Imeshindwa kutuma: ' + String(error?.message || error).slice(0, 250) });
    }
  }
};
