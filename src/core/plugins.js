import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/** Load command modules independently: one broken plugin must not stop startup. */
export async function loadPlugins(directory) {
  const registry = new Map();
  const errors = [];
  let files;

  try {
    files = (await readdir(directory)).filter(file => file.endsWith('.js')).sort();
  } catch (error) {
    return { registry, errors: [{ file: directory, message: error.message }] };
  }

  for (const file of files) {
    try {
      const moduleUrl = pathToFileURL(path.resolve(directory, file)).href;
      const plugin = (await import(moduleUrl)).default;
      if (!plugin || !Array.isArray(plugin.commands)) throw new Error('Plugin must export a default object with a commands array');

      for (const command of plugin.commands) {
        if (!command || typeof command.name !== 'string' || typeof command.execute !== 'function') {
          throw new Error('Each command requires a name and execute function');
        }
        const names = [command.name, ...(command.aliases ?? [])];
        for (const name of names) {
          const key = name.trim().toLowerCase();
          if (!/^[a-z0-9_-]+$/.test(key)) throw new Error(`Invalid command name: ${name}`);
          if (registry.has(key)) throw new Error(`Duplicate command or alias: ${key}`);
          registry.set(key, { ...command, name: command.name.toLowerCase(), plugin: plugin.name ?? file });
        }
      }
    } catch (error) {
      errors.push({ file, message: error.message });
    }
  }

  return { registry, errors };
}

export async function dispatchCommand({ text, prefix = '!', registry, context }) {
  const input = String(text ?? '').trim();
  if (!input.startsWith(prefix)) return null;

  const [name, ...args] = input.slice(prefix.length).trim().split(/\s+/);
  if (!name) return null;
  const command = registry.get(name.toLowerCase());
  if (!command) return `Sijaitambua amri hiyo. Tuma ${prefix}help kuona amri zilizopo.`;
  if (command.enabled === false) return 'Amri hii imezimwa kwa sasa.';
  if (command.permission === 'owner' && !context.isOwner) return 'Amri hii inapatikana kwa mmiliki wa bot pekee.';

  return command.execute({ ...context, args, command, prefix });
}

export function listCommands(registry) {
  return [...new Map([...registry.values()].map(command => [command.name, command])).values()]
    .sort((a, b) => a.name.localeCompare(b.name));
}
