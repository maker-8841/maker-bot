const axios = require("axios");
  const { herokuAppName, getHerokuApiKey } = require("../../Env/settings");
  const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      await ownerMiddleware(context, async () => {
          const herokuApiKey = getHerokuApiKey();
          const { client, m, text, Owner, prefix } = context;
          const fq = getFakeQuoted(m);
          if (!herokuAppName || !herokuApiKey) {
              await m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Heroku app name or API key not set, you clown.\n║  • Set HEROKU_APP_NAME and HEROKU_API_KEY first!\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
              return;
          }
          if (!text) {
              await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  SETVAR \n║  • \n║  • Provide a var and value, moron.\n║  • Format: ${prefix}setvar VAR_NAME=VALUE\n║  • Example: ${prefix}setvar MYCODE=254\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
              return;
          }
          async function setHerokuConfigVar(varName, value) {
              try {
                  const response = await axios.patch(
                      `https://api.heroku.com/apps/${herokuAppName}/config-vars`,
                      {
                          [varName]: value
                      },
                      {
                          headers: {
                              Authorization: `Bearer ${herokuApiKey}`,
                              Accept: "application/vnd.heroku+json; version=3",
                          },
                      }
                  );
                  if (response.status === 200) {
                      await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  SETVAR \n║  • \n║  • ${varName} updated to "${value}"\n║  • Wait 2min for bot to restart, be patient.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
                  } else {
                      await m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Failed to update the config var. Try again, loser.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
                  }
              } catch (error) {
                  const errorMessage = error.response?.data || error.message;
                  await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  HEROKU ERROR \n║  • \n║  • Failed to set config var.\n║  • ${errorMessage}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
                  console.error("Error updating config var:", errorMessage);
              }
          }
          const parts = text.split("=");
          if (parts.length !== 2) {
              await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • Invalid format, you illiterate fool.\n║  • Use: ${prefix}setvar VAR_NAME=VALUE\n║  • Example: ${prefix}setvar MYCODE=254\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
              return;
          }
          const varName = parts[0].trim();
          const value = parts[1].trim();
          await setHerokuConfigVar(varName, value);
      });
  };
  