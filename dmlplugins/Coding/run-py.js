module.exports = async (context) => {
      const { m } = context;
      const fq = getFakeQuoted(m);
  const {c, cpp, node, python, java} = require('compile-run');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
      if (m.quoted && m.quoted.text) {
          const code = m.quoted.text;
  async function runCode() {
    try {
      let result = await python.runSource(code);
      console.log(result);
      m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  PYTHON OUTPUT \n║  • \n║  • ${result.stdout || 'No output'}\n   ${result.stderr ? '├ stderr: ' + result.stderr + '\n   ' : ''}╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
    } catch (err) {
      console.log(err);
      m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  PYTHON ERROR \n║  • \n║  • ${err.stderr || err.message}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
    }
  }
  runCode();
  } else {
  m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  PYTHON COMPILER \n║  • \n║  • Quote a valid and short Python code\n║  • to compile, you absolute walnut.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot')
  }
  }
  