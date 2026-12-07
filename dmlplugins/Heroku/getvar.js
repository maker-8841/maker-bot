const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const axios = require("axios");
  const { herokuAppName, getHerokuApiKey } = require("../../Env/settings");
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  const SENSITIVE = ['heroku_api_key', 'api_key', 'database_url', 'session', 'secret', 'password', 'token', 'private_key', 'auth', 'key'];
  function isSensitive(key) {
      return SENSITIVE.some(s => key.toLowerCase().includes(s));
  }
  module.exports = async (context) => {
      await ownerMiddleware(context, async () => {
          const { client, m, text, prefix } = context;
          const fq = getFakeQuoted(m);
          const herokuApiKey = getHerokuApiKey();
          if (!herokuAppName || !herokuApiKey) {
              return await m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • HEROKU_APP_NAME or HEROKU_API_KEY not set.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
          }
          if (!text) {
              return await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Usage: ${prefix}getvar VAR_NAME\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
          const varName = text.trim().split(" ")[0];
          if (isSensitive(varName)) {
              return await m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • That variable is protected and cannot be retrieved. 🔒\n║  • For your own security.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
          }
          if (m.isGroup) {
              return await m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Use this command in your DM only, not in groups. 🔒\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
          }
          try {
              const response = await axios.get(`https://api.heroku.com/apps/${herokuAppName}/config-vars`, {
                  headers: { Authorization: `Bearer ${herokuApiKey}`, Accept: "application/vnd.heroku+json; version=3" }
              });
              const varValue = response.data[varName];
              if (varValue !== undefined) {
                  await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  GETVAR \n║  • \n║  • ${varName} = ${varValue}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
              } else {
                  await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Var "${varName}" doesn't exist.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
              }
          } catch (error) {
              await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Failed to fetch var.\n║  • ${error.response?.data || error.message}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
      });
  };
  