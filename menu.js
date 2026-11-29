export default {
  name: 'MAKER Menu',
  commands: [{
    name: 'menu', aliases: ['help', 'commands'], category: 'main', description: 'Orodha ya commands zote', usage: '.menu',
    async execute({ registry, prefix = '.' }) {
      const unique = [...new Map([...registry.values()].map(c => [c.name, c])).values()];
      const groups = new Map();
      for (const c of unique) { const cat = c.category || 'other'; if (!groups.has(cat)) groups.set(cat, []); groups.get(cat).push(c); }
      const labels = { main: '🏠 MAIN', owner: '👑 OWNER', group: '👥 GROUP', tools: '🧰 TOOLS' };
      let out = `╭━━〔 MAKER BOY BLACK 〕━━╮\n┃ 🤖 MAKER BOT\n┃ ⚡ Simple • Fast • Reliable\n┃ Prefix: ${prefix}\n╰━━━━━━━━━━━━━━━━━━╯`;
      for (const [cat, commands] of groups) {
        out += `\n\n${labels[cat] || `📂 ${cat.toUpperCase()}`}`;
        for (const c of commands.sort((a,b) => a.name.localeCompare(b.name))) out += `\n${prefix}${c.name} — ${c.description || 'Command'}`;
      }
      return out;
    }
  }]
};
