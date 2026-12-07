const fetch = require('node-fetch');
  const cheerio = require('cheerio');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      const { m, text } = context;
      const fq = getFakeQuoted(m);
      if (!text) return m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Provide a valid web link to inspect, dimwit.\n║  • Bot will crawl HTML, CSS, JS, and media.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
      if (!/^https?:\/\//i.test(text)) {
          return m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • URL must start with http:// or https://, genius.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
      }
      try {
          const response = await fetch(text);
          const html = await response.text();
          const $ = cheerio.load(html);
          const mediaFiles = [];
          $('img[src], video[src], audio[src]').each((i, element) => {
              let src = $(element).attr('src');
              if (src) {
                  mediaFiles.push(src);
              }
          });
          const cssFiles = [];
          $('link[rel="stylesheet"]').each((i, element) => {
              let href = $(element).attr('href');
              if (href) {
                  cssFiles.push(href);
              }
          });
          const jsFiles = [];
          $('script[src]').each((i, element) => {
              let src = $(element).attr('src');
              if (src) {
                  jsFiles.push(src);
              }
          });
          await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  HTML CONTENT \n║  • \n   ${html}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          if (cssFiles.length > 0) {
              for (const cssFile of cssFiles) {
                  const cssResponse = await fetch(new URL(cssFile, text));
                  const cssContent = await cssResponse.text();
                  await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  CSS FILE \n║  • \n   ${cssContent}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
              }
          } else {
              await m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • No external CSS files found.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
          }
          if (jsFiles.length > 0) {
              for (const jsFile of jsFiles) {
                  const jsResponse = await fetch(new URL(jsFile, text));
                  const jsContent = await jsResponse.text();
                  await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  JS FILE \n║  • \n   ${jsContent}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
              }
          } else {
              await m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • No external JavaScript files found.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
          }
          if (mediaFiles.length > 0) {
              await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  MEDIA FILES \n║  • \n   ${mediaFiles.map(f => `├ ${f}`).join('\n   ')}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          } else {
              await m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • No media files found. Empty site, empty soul.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
          }
      } catch (error) {
          console.error(error);
          return m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Error fetching website content. Site's probably trash.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot");
      }
  };
  