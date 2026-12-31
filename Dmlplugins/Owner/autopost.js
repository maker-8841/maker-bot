import fs from 'fs';
import path from 'path';
import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { getSettings } from '../../database/config.js';

// Keep this file path identical to index.js CHANNEL_AUTO_POST_SETTINGS_FILE.
const SETTINGS_FILE = path.join(process.cwd(), 'channel-auto-post-settings.json');
const DEFAULT_INTERVAL_MINUTES = 20;
const DEFAULT_DEVELOPMENT_INTERVAL_MINUTES = 120;

function readSettings() {
  try {
    const saved = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'));
    const interval = Number(saved?.intervalMinutes);
    return {
      enabled: saved?.enabled === undefined ? true : saved.enabled === true,
      intervalMinutes: Number.isInteger(interval) && interval >= 20 && interval <= 10080
        ? (interval === 240 ? DEFAULT_INTERVAL_MINUTES : interval)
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
  aliases: ['channelautopost', 'autochannelpost'],
  description: 'Check or control MAKER-BOT automatic WhatsApp Channel posts.',
  run: async (context) => {
    await ownerMiddleware(context, async () => {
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
              '╭─❏ 「 CHANNEL AUTO-POST 」',
              '│ Status: ' + (current.enabled ? 'ENABLED ✅' : 'DISABLED ⛔'),
              '│ Bot training quiz: every ' + current.intervalMinutes + ' minutes',
              '│ Development topics: every ' + current.developmentIntervalMinutes + ' minutes',
              '│ Next language: ' + (state.nextLanguage === 'sw' ? 'Kiswahili' : 'English'),
              '│ Last attempt: ' + (state.lastAttemptAt || 'No attempt recorded'),
              '│ Last successful post: ' + (state.lastPostedAt || 'No successful post recorded'),
              '│ Latest delivery: ' + (latest?.status || 'No post recorded'),
              (state.lastError || latestFailure?.error) ? '│ Latest error: ' + String(state.lastError || latestFailure.error).slice(0, 180) : '',
              '│',
              '│ Enable: ' + prefix + 'autopost on',
              '│ Disable: ' + prefix + 'autopost off',
              '│ Check status: ' + prefix + 'autopost status',
              '╰───────────────'
            ].filter(Boolean).join('\n')
          });
        }

        if (action === 'on' || action === 'enable' || action === 'start') {
          const next = { ...current, enabled: true };
          writeSettings(next);
          console.log('[CHANNEL AUTO-POST] Enabled by owner command.');
          return await client.sendMessage(m.chat, {
            text: '✅ Channel Auto-Post is now ENABLED. It will use the saved schedule of every ' + next.intervalMinutes + ' minutes.'
          });
        }

        const intervalMatch = action.match(/^(?:interval|muda|time)\s+(\d+)$/);
        if (intervalMatch) {
          const minutes = Number(intervalMatch[1]);
          if (!Number.isInteger(minutes) || minutes < 20 || minutes > 10080) {
            return await client.sendMessage(m.chat, { text: 'Tumia dakika 20 hadi 10080. Mfano: ' + prefix + 'autopost interval 40' });
          }
          const next = { ...current, intervalMinutes: minutes };
          writeSettings(next);
          return await client.sendMessage(m.chat, { text: '✅ Muda wa mafunzo ya MAKER-BOT umewekwa kila dakika ' + minutes + '. Mada za development zitaendelea kila dakika ' + next.developmentIntervalMinutes + '.' });
        }

        const developmentMatch = action.match(/^(?:development|dev)\s+(\d+)$/);
        if (developmentMatch) {
          const minutes = Number(developmentMatch[1]);
          if (!Number.isInteger(minutes) || minutes < 60 || minutes > 10080) {
            return await client.sendMessage(m.chat, { text: 'Muda wa development uwe dakika 60 hadi 10080. Mfano: ' + prefix + 'autopost development 120' });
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
            text: '⛔ Channel Auto-Post is now DISABLED. Scheduled posts will stop until you enable it again.'
          });
        }

        return await client.sendMessage(m.chat, {
          text: 'MATUMIZI YA AUTO-POST:\n' + prefix + 'autopost status\n' + prefix + 'autopost on\n' + prefix + 'autopost off\n' + prefix + 'autopost interval 20 (au 40)\n' + prefix + 'autopost development 120'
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
