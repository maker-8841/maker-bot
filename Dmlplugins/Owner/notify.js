import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { getNotifyUsers } from '../../database/config.js';

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export default async (context) => {
  await ownerMiddleware(context, async () => {
    const { client, m, text } = context;
    const announcement = String(text || '').trim();

    if (!announcement) {
      return client.sendMessage(m.chat, {
        text: 'Tumia: .notify ujumbe wako\nMfano: .notify 📢 MAKER-BOT imeboreshwa!'
      });
    }

    try {
      const users = await getNotifyUsers();
      const botNumber = String(client?.user?.id || '').split('@')[0].split(':')[0].replace(/\D/g, '');
      const recipients = [...new Set(users)].filter(number =>
        number && number !== botNumber && number.length >= 7 && number.length <= 15
      );

      if (!recipients.length) {
        return client.sendMessage(m.chat, {
          text: 'Bado hakuna watumiaji waliosajiliwa kwa Notify. Watumiaji wataongezwa wanapotumia command za MAKER-BOT.'
        });
      }

      await client.sendMessage(m.chat, {
        text: `⏳ Ninatuma taarifa binafsi kwa watumiaji ${recipients.length} wa MAKER-BOT...`
      });

      let sent = 0;
      let failed = 0;
      const message = `📢 *TAARIFA RASMI — MAKER-BOT*\n\n${announcement}\n\n🤖 MAKER-BOT | MAKER TECH`;

      for (const number of recipients) {
        try {
          await client.sendMessage(`${number}@s.whatsapp.net`, { text: message });
          sent++;
        } catch (error) {
          failed++;
          console.error(`[NOTIFY FAILED] ${number}:`, error?.message || error);
        }
        await sleep(900);
      }

      await client.sendMessage(m.chat, {
        text: `✅ *NOTIFY IMEKAMILIKA*\n\nUjumbe umefika: ${sent}\nImeshindikana: ${failed}\nJumla ya waliolengwa: ${recipients.length}`
      });
    } catch (error) {
      console.error('[NOTIFY ERROR]', error?.stack || error);
      await client.sendMessage(m.chat, {
        text: `❌ Notify imeshindwa: ${error?.message || 'Hitilafu isiyojulikana'}`
      });
    }
  });
};
