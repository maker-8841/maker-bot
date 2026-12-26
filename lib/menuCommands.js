
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

const CATEGORY_DIRS = [
    'General', 'Settings', 'Owner', 'Dev', 'Heroku',
    'Privacy', 'Group', 'AI', 'Downloader', 'Editing',
    'Logos', 'Anime', 'NSFW', 'Tools', 'Reactions',
    'Coding', 'Search', 'Games', 'Sports'
];

export async function getCommandCategories() {
    const categories = [];
    let total = 0;

    for (const dir of CATEGORY_DIRS) {
        const baseDir = path.join(process.cwd(), 'Dmlplugins', dir);
        const commands = [];

        async function scanFolder(folder) {
            let files;

            try {
                files = fs.readdirSync(folder, { withFileTypes: true });
            } catch {
                return;
            }

            for (const entry of files) {
                const fullPath = path.join(folder, entry.name);

                if (entry.isDirectory()) {
                    await scanFolder(fullPath);
                    continue;
                }

                if (
                    !entry.isFile() ||
                    !entry.name.endsWith('.js') ||
                    entry.name === 'links.js'
                ) continue;

                try {
                    const modUrl = pathToFileURL(fullPath).href;
                    const modRaw = await import(modUrl);
                    const mod = modRaw.default !== undefined
                        ? modRaw.default
                        : modRaw;

                    if (Array.isArray(mod)) {
                        for (const cmd of mod) {
                            if (cmd?.name && typeof cmd.run === 'function') {
                                commands.push(cmd.name);
                            }
                        }
                    } else if (
                        mod &&
                        typeof mod === 'object' &&
                        typeof mod.name === 'string' &&
                        typeof mod.run === 'function'
                    ) {
                        commands.push(mod.name);
                    } else if (typeof mod === 'function') {
                        commands.push(path.basename(entry.name, '.js'));
                    } else {
                        commands.push(path.basename(entry.name, '.js'));
                    }
                } catch (error) {
                    console.log(
                        `[MENU SCAN] ${fullPath}:`,
                        error.message
                    );
                    commands.push(path.basename(entry.name, '.js'));
                }
            }
        }

        await scanFolder(baseDir);

        const uniqueCommands = [...new Set(commands)];

        if (uniqueCommands.length) {
            uniqueCommands.sort((a, b) => a.localeCompare(b));

            categories.push({
                name: dir.toUpperCase(),
                commands: uniqueCommands
            });

            total += uniqueCommands.length;
        }
    }

    return { categories, total };
}
