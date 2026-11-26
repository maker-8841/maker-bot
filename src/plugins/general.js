const commands = [
  { name: 'menu', aliases: ['help'], category: 'general', description: 'Show the command menu', usage: '!menu', async execute({ registry, prefix }) {
    const categories = new Map();
    for (const command of new Map([...registry.values()].map(item => [item.name, item])).values()) {
      const category = command.category || 'general';
      if (!categories.has(category)) categories.set(category, []);
      categories.get(category).push(`${prefix}${command.name} — ${command.description || 'No description'}`);
    }
    return ['*MAKER BOT MENU*', ...[...categories].map(([category, items]) => `\n*${category.toUpperCase()}*\n${items.join('\n')}`)].join('\n');
  }},
  { name: 'ping', aliases: ['alive'], category: 'general', description: 'Check bot responsiveness', usage: '!ping', async execute() { return 'Pong!'; } },
  { name: 'runtime', category: 'general', description: 'Show process uptime', usage: '!runtime', async execute({ runtime }) { return `Runtime: ${runtime}`; } },
  { name: 'info', category: 'general', description: 'Show bot information', usage: '!info', async execute({ botName, version }) { return `${botName} v${version}`; } },
];
export default { name: 'general', commands };
