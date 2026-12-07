module.exports = async (context) => {
  const { client, m, text } = context;
  const fq = getFakeQuoted(m);
  const wiki = require('wikipedia');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
          try {
              if (!text) return m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Provide a term to search, you lazy fool.\n║  • E.g: What is JavaScript!\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot")
              const con = await wiki.summary(text);
              const texa = `╔═✦「 Maker-Bot 」✦═╗\n   ║  WIKIPEDIA \n║  • \n║  • Title: ${con.title}\n║  • Desc: ${con.description}\n║  • \n║  • Summary: ${con.extract}\n║  • \n║  • URL: ${con.content_urls.mobile.page}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
              m.reply(texa)
          } catch (err) {
              console.log(err)
              return m.reply("╔═✦「 Maker-Bot 」✦═╗\n║  • Got 404. Couldn't find anything, try harder.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot")
          }
      }
  