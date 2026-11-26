const commands = [
  {
    name: 'menu', aliases: ['help'], category: 'general', description: 'Orodha ya amri', usage: '!menu',
    async execute({ registry, prefix }) {
      const categories = new Map();
      for (const command of new Map([...registry.values()].map(item => [item.name, item])).values()) {
        const category = command.category ?? 'general';
        if (!categories.has(category)) categories.set(category, []);
        categories.get(category).push(`${prefix}${command.name} — ${command.description ?? 'Hakuna maelezo'}`);
      }
      return ['*MAKER BOT — MENU*', ...[...categories.entries()].map(([category, items]) => `\n*${category.toUpperCase()}*\n${items.join('\n')}`)].join('\n');
    },
  },
  {
    name: 'ping', category: 'general', description: 'Pima kama bot inajibu', usage: '!ping',
    async execute() { return 'Pong! 🏓'; },
  },
  {
    name: 'alive', category: 'general', description: 'Angalia hali ya bot', usage: '!alive',
    async execute({ runtime }) { return `MAKER BOT iko hewani. Runtime: ${runtime}.`; },
  },
  {
    name: 'runtime', category: 'general', description: 'Onyesha muda wa bot', usage: '!runtime',
    async execute({ runtime }) { return `Runtime ya MAKER BOT: ${runtime}`; },
  },
  {
    name: 'info', category: 'general', description: 'Taarifa za bot', usage: '!info',
    async execute({ botName, version }) { return `${botName} v${version} — WhatsApp Business automation.`; },
  },
  {
    name: 'support', category: 'general', description: 'Taarifa za msaada', usage: '!support',
    async execute() { return 'MAKER BOT support: wasiliana na msimamizi wa huduma yako.'; },
  },
];

export default { name: 'general', commands };
