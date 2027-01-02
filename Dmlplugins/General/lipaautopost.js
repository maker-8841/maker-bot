import { withChannelCommandAccess } from '../../lib/channelCommandAccess.js';
import { getLipaAutoPostStatus, setLipaAutoPostEnabled, setLipaAutoPostInterval } from '../../lib/lipaSupervisorAutoPost.js';

export default {
  name: 'lipaautopost',
  aliases: ['lipaauto'],
  description: 'Simamia AutoPost ya LIPA SUPERVISOR VODACOM',
  run: async (context) => {
    await withChannelCommandAccess(context, 'LIPA', async () => {
      const { m, text = '' } = context;
      const parts = String(text).trim().split(/\\s+/).filter(Boolean);
      const action = (parts[0] || 'status').toLowerCase();

      try {
        if (action === 'on') {
          await setLipaAutoPostEnabled(true);
          return m.reply('✅ LIPA SUPERVISOR VODACOM AutoPost imewashwa.');
        }
        if (action === 'off') {
          await setLipaAutoPostEnabled(false);
          return m.reply('⏸️ LIPA SUPERVISOR VODACOM AutoPost imesimamishwa.');
        }
        if (action === 'interval') {
          const minutes = Number(parts[1]);
          if (!Number.isInteger(minutes) || minutes < 240 || minutes > 10080) {
            return m.reply('Tumia: .lipaautopost interval 360\\nKiwango: dakika 240 hadi 10080 (saa 4 hadi siku 7).');
          }
          await setLipaAutoPostInterval(minutes);
          return m.reply('✅ Muda wa AutoPost umewekwa kuwa dakika ' + minutes + '.');
        }
        if (action !== 'status') {
          return m.reply('Matumizi:\\n.lipaautopost status\\n.lipaautopost on\\n.lipaautopost off\\n.lipaautopost interval 360');
        }

        const s = await getLipaAutoPostStatus();
        return m.reply(
          '📢 *LIPA SUPERVISOR VODACOM — AUTOPOST*\\n\\n' +
          'Hali: ' + (s.enabled ? 'IMEWASHWA' : 'IMESIMAMISHWA') + '\\n' +
          'Ratiba: kila dakika ' + s.intervalMinutes + '\\n' +
          'Post ya mwisho: ' + (s.lastPostedAt || 'Bado hakuna') + '\\n' +
          'Hitilafu ya mwisho: ' + (s.lastError || 'Hakuna') + '\\n\\n' +
          'Channel: ' + s.channelJid
        );
      } catch (error) {
        console.error('[LIPA AUTO-POST COMMAND] Failed:', error?.stack || error);
        return m.reply('❌ Imeshindikana: ' + (error?.message || error));
      }
    });
  }
};
