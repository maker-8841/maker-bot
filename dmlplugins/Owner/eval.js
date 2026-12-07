const ownerMiddleware = require('../../utils/botUtil/Ownermiddleware');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  const BLOCKED_PATTERNS = [
      /process\.env/,
      /config\/settings/,
      /require\s*\(\s*['"].*settings['"]/
  ];
  module.exports = async (context) => {
      await ownerMiddleware(context, async () => {
          const { client, m, text } = context;
          const fq = getFakeQuoted(m);
          try {
              const trimmedText = text.trim();
              if (!trimmedText) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n║  • \n║  • No command provided for eval!\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
              for (const pattern of BLOCKED_PATTERNS) {
                  if (pattern.test(trimmedText)) return m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  BLOCKED \n║  • \n║  • That eval is blocked for security.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
              }
              let evaled = await eval(trimmedText);
              if (typeof evaled !== 'string') evaled = require('util').inspect(evaled);
              if (evaled && evaled !== 'undefined' && evaled !== 'null') await m.reply(evaled);
          } catch (err) {
              await m.reply(`╔═✦「 Maker-Bot 」✦═╗\n   ║  EVAL ERROR \n║  • \n║  • ${String(err)}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`);
          }
      });
  };
  