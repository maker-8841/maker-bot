import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export async function loadPlugins(directory) {
  const registry = new Map();
  const errors = [];
  const walk = async dir => {
    for (const entry of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.isFile() && entry.name.endsWith('.js')) files.push(full);
    }
  };
  const files = [];
  await walk(directory);
  for (const file of files.sort()) {
    try {
      const plugin = (await import(pathToFileURL(path.resolve(file)).href)).default;
      if (!plugin || !Array.isArray(plugin.commands)) throw new Error('Plugin must export { name, commands: [] }');
      const local = [];
      for (const command of plugin.commands) {
        if (!command || typeof command.name !== 'string' || typeof command.execute !== 'function') throw new Error('Each command requires name and execute');
        for (const alias of [command.name, ...(command.aliases ?? [])]) {
          const key = alias.trim().toLowerCase();
          if (!/^[a-z0-9_-]+$/.test(key) || registry.has(key) || local.some(item => item === key)) throw new Error(`Invalid or duplicate command: ${key}`);
          local.push(key);
        }
      }
      for (const command of plugin.commands) for (const alias of [command.name, ...(command.aliases ?? [])]) {
        registry.set(alias.toLowerCase(), { ...command, name: command.name.toLowerCase(), plugin: plugin.name ?? path.basename(file) });
      }
    } catch (error) { errors.push({ file: path.relative(directory, file), message: error.message }); }
  }
  return { registry, errors };
}

export async function dispatchCommand({ text, prefix = '!', registry, context }) {
  const input = String(text ?? '').trim();
  if (!input.startsWith(prefix)) return null;
  const [name, ...args] = input.slice(prefix.length).trim().split(/\s+/);
  if (!name) return null;
  const command = registry.get(name.toLowerCase());
  if (!command) return `Unknown command. Use ${prefix}help.`;
  if (command.enabled === false) return 'This command is disabled.';
  if (command.permission === 'owner' && !context.isOwner) return 'This command is restricted to the bot owner.';
  return command.execute({ ...context, args, command, prefix });
}

export function listCommands(registry) {
  return [...new Map([...registry.values()].map(command => [command.name, command])).values()].sort((a,b) => a.name.localeCompare(b.name));
}
