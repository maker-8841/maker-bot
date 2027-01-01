import { startMakerGuide } from '../../lib/makerGuide.js';

export default {
  name: 'msaada',
  aliases: ['guide', 'helpme', 'assist', 'nisaidie'],
  description: 'Guided help for users who do not know which bot command to use',
  run: async ({ client, m }) => {
    await client.sendMessage(m.chat, { text: startMakerGuide(m) });
  }
};
