const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      const { m, text } = context;
      const fq = getFakeQuoted(m);
      const { node } = require('compile-run');
      let code = text;
      if (m.quoted && m.quoted.text) {
          code = m.quoted.text;
      }
      if (!code) {
          return m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  JS COMPILER \n║  • \n║  • Provide JavaScript code or quote one.\n║  • Example: .runjs console.log("hello")\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
      }
      try {
          let result = await node.runSource(code);
          console.log(result);
          let output = result.stdout || 'No output';
          let error = result.stderr ? `├ stderr: ${result.stderr}\n   ` : '';
          m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  JS OUTPUT \n║  • \n║  • ${output}\n   ${error}╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      } catch (err) {
          console.log(err);
          m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  JS ERROR \n║  • \n║  • ${err.stderr || err.message}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      }
  };