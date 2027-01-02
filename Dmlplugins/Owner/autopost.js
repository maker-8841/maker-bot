import fs from 'fs';
import path from 'path';
import { withChannelCommandAccess } from '../../lib/channelCommandAccess.js';
import { getSettings } from '../../database/config.js';

// Keep this file path identical to index.js CHANNEL_AUTO_POST_SETTINGS_FILE.
const SETTINGS_FILE = path.join(process.cwd(), 'channel-auto-post-settings.json');
const DEFAULT_INTERVAL_MINUTES = 240;
const DEFAULT_DEVELOPMENT_INTERVAL_MINUTES = 120;

function readSettings() {
  try {
    const saved = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'));
    const interval = Number(saved?.intervalMinutes);
    return {
      enabled: saved?.enabled === undefined ? true : saved.enabled === true,
      intervalMinutes: Number.isInteger(interval) && interval >= 240 && interval <= 10080
        ? interval
        : DEFAULT_INTERVAL_MINUTES,
      developmentIntervalMinutes: Number.isInteger(Number(saved?.developmentIntervalMinutes)) && Number(saved.developmentIntervalMinutes) >= 60 && Number(saved.developmentIntervalMinutes) <= 10080
        ? Number(saved.developmentIntervalMinutes)
        : DEFAULT_DEVELOPMENT_INTERVAL_MINUTES
    };
  } catch (error) {
    if (error?.code !== 'ENOENT') {
      console.error('[CHANNEL AUTO-POST COMMAND] Settings read failed:', error?.message || error);
    }
    return { enabled: true, intervalMinutes: DEFAULT_INTERVAL_MINUTES, developmentIntervalMinutes: DEFAULT_DEVELOPMENT_INTERVAL_MINUTES };
  }
}

function writeSettings(settings) {
  const dir = path.dirname(SETTINGS_FILE);
  const tempFile = path.join(dir, 'channel-auto-post-settings.json.tmp');
  fs.writeFileSync(tempFile, JSON.stringify(settings, null, 2) + '\n', 'utf8');
  fs.renameSync(tempFile, SETTINGS_FILE);
}

export default {
  name: 'autopost',
  aliases: ['channelautopost', 'autochannelpost', 'makertechautopost', 'makertechauto'],
  description: 'Simamia AutoPost ya MAKER-TECH bila kuathiri LIPA SUPERVISOR VODACOM.',
  run: async (context) => {
    await withChannelCommandAccess(context, 'MAKERTECH', async () => {
      const { client, m, text = '', prefix = '.' } = context;
      const action = String(text).trim().toLowerCase();
      try {
        const current = readSettings();
        if (!action || action === 'status' || action === 'check') {
          const saved = await getSettings();
          const state = saved?.channel_auto_post_state || {};
          const deliveries = Object.values(state.deliveries || {});
          const latest = deliveries[deliveries.length - 1] || null;
          const latestFailure = [...deliveries].reverse().find(item => item?.status === 'unknown' && item?.error);
          return await client.sendMessage(m.chat, {
            text: [
              '╭─❏ 「 MAKER-TECH AUTO-POST 」',
              '│ Status: ' + (current.enabled ? 'ENABLED ✅' : 'DISABLED ⛔'),
              '│ Ratiba ya post: kila dakika ' + current.intervalMinutes + ' minutes',
              '│ Mada za teknolojia: kila dakika ' + current.developmentIntervalMinutes + ' minutes',
              '│ Next language: ' + (state.nextLanguage === 'sw' ? 'Kiswahili' : 'English'),
              '│ Last attempt: ' + (state.lastAttemptAt || 'No attempt recorded'),
              '│ Last successful post: ' + (state.lastPostedAt || 'No successful post recorded'),
              '│ Latest delivery: ' + (latest?.status || 'No post recorded'),
              (state.lastError || latestFailure?.error) ? '│ Latest error: ' + String(state.lastError || latestFailure.error).slice(0, 180) : '',
              '│',
              '│ Washa: ' + prefix + 'makertechautopost on',
              '│ Zima: ' + prefix + 'makertechautopost off',
              '│ Hali: ' + prefix + 'makertechautopost status',
              '╰───────────────'
            ].filter(Boolean).join('\n')
          });
        }

        if (action === 'on' || action === 'enable' || action === 'start') {
          const next = { ...current, enabled: true };
          writeSettings(next);
          console.log('[CHANNEL AUTO-POST] Enabled by owner command.');
          return await client.sendMessage(m.chat, {
            text: '✅ MAKER-TECH AutoPost imewashwa. Itatumia ratiba ya kila dakika ' + next.intervalMinutes + ' minutes.'
          });
        }

        const intervalMatch = action.match(/^(?:interval|muda|time)\s+(\d+)$/);
        if (intervalMatch) {
          const minutes = Number(intervalMatch[1]);
          if (!Number.isInteger(minutes) || minutes < 240 || minutes > 10080) {
            return await client.sendMessage(m.chat, { text: 'Tumia dakika 240 hadi 10080 (saa 4 hadi siku 7). Mfano: ' + prefix + 'makertechautopost interval 240' });
          }
          const next = { ...current, intervalMinutes: minutes };
          writeSettings(next);
          return await client.sendMessage(m.chat, { text: '✅ Ratiba ya MAKER-TECH imewekwa kila dakika ' + minutes + '. Mada za development zitaendelea kila dakika ' + next.developmentIntervalMinutes + '.' });
        }

        const developmentMatch = action.match(/^(?:development|dev)\s+(\d+)$/);
        if (developmentMatch) {
          const minutes = Number(developmentMatch[1]);
          if (!Number.isInteger(minutes) || minutes < 60 || minutes > 10080) {
            return await client.sendMessage(m.chat, { text: 'Muda wa mada za teknolojia uwe dakika 60 hadi 10080. Mfano: ' + prefix + 'makertechautopost development 120' });
          }
          const next = { ...current, developmentIntervalMinutes: minutes };
          writeSettings(next);
          return await client.sendMessage(m.chat, { text: '✅ Mada za development sasa zitatumwa kila dakika ' + minutes + '.' });
        }

        if (action === 'off' || action === 'disable' || action === 'stop') {
          const next = { ...current, enabled: false };
          writeSettings(next);
          console.log('[CHANNEL AUTO-POST] Disabled by owner command.');
          return await client.sendMessage(m.chat, {
            text: '⛔ MAKER-TECH AutoPost imesimamishwa. Ratiba zake zitasimama hadi uiwashe tena.'
          });
        }

        return await client.sendMessage(m.chat, {
          text: 'COMMANDS ZA MAKER-TECH:\n' + prefix + 'makertechautopost status\n' + prefix + 'makertechautopost on\n' + prefix + 'makertechautopost off\n' + prefix + 'makertechautopost interval 240 (au zaidi)\n' + prefix + 'makertechautopost development 120'
        });
      } catch (error) {
        console.error('[CHANNEL AUTO-POST COMMAND] Failed:', error?.stack || error);
        return await client.sendMessage(m.chat, {
          text: '❌ Could not update Auto-Post settings: ' + String(error?.message || error).slice(0, 250)
        });
      }
    });
  }
};
