const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
      const { m } = context;
      const fq = getFakeQuoted(m);
      const Obf = require("javascript-obfuscator");
      if (m.quoted && m.quoted.text) {
          const forq = m.quoted.text;
          const obfuscationResult = Obf.obfuscate(forq, {
              compact: true,
              controlFlowFlattening: true,
              controlFlowFlatteningThreshold: 1,
              numbersToExpressions: true,
              simplify: true,
              stringArrayShuffle: true,
              splitStrings: true,
              stringArrayThreshold: 1
          });
          console.log("Successfully encrypted the code");
          m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  ENCRYPTED \n║  • \n║  • ${obfuscationResult.getObfuscatedCode()}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
      } else {
          m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  ENCRYPT \n║  • \n║  • Tag a valid JavaScript code to encrypt!\n║  • Stop wasting my time.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
      }
  };