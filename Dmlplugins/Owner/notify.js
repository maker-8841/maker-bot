import broadcastHandler from './broadcast.js';

// Keep .notify separate from group broadcast aliases. This command always
// enters the private MAKER-BOT user notification branch in broadcastHandler.
export default async (context) => {
    return broadcastHandler({ ...context, command: 'notify' });
};
