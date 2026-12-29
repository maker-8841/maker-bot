import { commandsReady, totalCommands, getRegisteredCommandCategories } from '../handlers/commandHandler.js';

export async function getCommandCategories() {
    await commandsReady;
    const categories = getRegisteredCommandCategories();
    return { categories, total: totalCommands };
}
