function dmlBox(title, lines, footer = '> ©Powered by Maker-Bot') {
      const list = Array.isArray(lines) ? lines : [String(lines || '')];
      const body = list.map(line => `║  • ${line}`).join('\n   ');
      return `╔═✦「 Maker-Bot 」✦═╗\n   ║  ${title}\n   ║\n   ${body}\n   ╚═✦══════════════✦═╝\n   ${footer}`;
  }
  module.exports = { dmlBox };
  