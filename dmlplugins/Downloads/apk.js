const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      const { client, m, text, fetchJson } = context;
      const fq = getFakeQuoted(m);
      try {
          if (!text) return m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Provide an app name, you brainless creature!\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
          await client.sendMessage(m.chat, { react: { text: "⌛", key: m.key } });
          const data = await fetchJson(`https://ws75.aptoide.com/api/7/apps/search/query=${encodeURIComponent(text)}`);
          if (!data?.datalist?.list?.length) {
              await client.sendMessage(m.chat, { react: { text: "❌", key: m.key } });
              return m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • App not found!\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
          }
          const app = data.datalist.list[0];
          const apkUrl = app.file?.path;
          if (!apkUrl) {
              await client.sendMessage(m.chat, { react: { text: "❌", key: m.key } });
              return m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • APK download link not available!\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
          }
          await client.sendMessage(
              m.chat,
              {
                  document: { url: apkUrl },
                  fileName: `${app.name}.apk`,
                  mimetype: "application/vnd.android.package-archive"
              },
              { quoted: fq }
          );
          await client.sendMessage(m.chat, { react: { text: "✅", key: m.key } });
      } catch (error) {
          await client.sendMessage(m.chat, { react: { text: "❌", key: m.key } });
          m.reply("╔═✦「 Maker-Bot 」✦═╗\n   ║  APK ERROR \n║  • \n║  • APK download failed, not my problem.\n║  • " + error + "\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
      }
  };
  