const { botname } = require('../../Env/settings');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  const { dmlBox } = require('../../lib/dmlBox');
  function detectPlatform() {
      if (process.env.DYNO)                                          return 'Heroku 🟣';
      if (process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID) return 'Railway 🚂';
      if (process.env.RENDER)                                        return 'Render 🔵';
      if (process.env.REPLIT_DEPLOYMENT || process.env.REPL_ID)     return 'Replit 🌀';
      if (process.env.FLY_APP_NAME)                                  return 'Fly.io 🪰';
      if (process.env.KOYEB_SERVICE_ID)                              return 'Koyeb ⚡';
      if (process.env.VERCEL)                                        return 'Vercel ▲';
      if (process.env.CYCLIC_APP_ID)                                 return 'Cyclic 🔁';
      if (process.env.K_SERVICE || process.env.FUNCTION_TARGET)      return 'Google Cloud ☁️';
      if (process.env.AWS_LAMBDA_FUNCTION_NAME)                      return 'AWS Lambda λ';
      const os = process.platform;
      if (os === 'linux')   return 'VPS/Linux 🖥️';
      if (os === 'darwin')  return 'macOS 🍎';
      if (os === 'win32')   return 'Windows 🪟';
      return `Local (${os}) 🖥️`;
  }
  module.exports = {
      name: 'ping',
      aliases: ['p', 'speed', 'latency', 'response', 'pong'],
      description: 'Checks the bot response time and server status',
      run: async (context) => {
          const { client, m, dmlspeed } = context;
          const fq = getFakeQuoted(m);
          const bName = botname || 'Maker-Bot';
          try {
              // React in background — do not delay the actual reply
              client.sendMessage(m.chat, { react: { text: '⚡', key: m.key } }).catch(() => {});
              const startTime = Date.now();
              const latency = Date.now() - startTime;
              const responseSpeed = (dmlspeed || 0.0094).toFixed(4);
              const formatUptime = (seconds) => {
                  const d = Math.floor(seconds / 86400);
                  const h = Math.floor((seconds % 86400) / 3600);
                  const min = Math.floor((seconds % 3600) / 60);
                  const s = Math.floor(seconds % 60);
                  return [d && `${d}d`, h && `${h}h`, min && `${min}m`, s && `${s}s`].filter(Boolean).join(' ') || '0s';
              };
              const mem = process.memoryUsage();
              const usedMB = (mem.rss / 1024 / 1024).toFixed(2);
              const totalMB = (mem.heapTotal / 1024 / 1024).toFixed(2);
              const platform = detectPlatform();
              const text = dmlBox('Pɪɴɢ', [
                  `𝐋𝐚𝐭𝐞𝐧𝐜𝐲 : ${responseSpeed}ms`,
                  `𝐒𝐞𝐫𝐯𝐞𝐫 𝐓𝐢𝐦𝐞 : ${new Date().toLocaleString()}`,
                  `𝐔𝐩𝐭𝐢𝐦𝐞 : ${formatUptime(process.uptime())}`,
                  `𝐌𝐞𝐦𝐨𝐫𝐲 : ${usedMB}/${totalMB} MB`,
                  `𝐍𝐨𝐝𝐞𝐉𝐒 : ${process.version}`,
                  `𝐏𝐥𝐚𝐭𝐟𝐨𝐫𝐦 : ${platform}`
              ]);
              await client.sendMessage(m.chat, { text }, { quoted: fq });
          } catch (error) {
              await m.reply(dmlBox('Pɪɴɢ Fᴀɪʟᴇᴅ', [
                  'The ping command crashed.',
                  'Much like your life choices.'
              ]));
          }
      }
  };
  