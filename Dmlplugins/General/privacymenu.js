import { sendBotMenuImage } from '../../lib/sendBotMenuImage.js';
import { DateTime } from 'luxon';
import fs from 'fs';
import { getSettings } from '../../database/config.js';

export default {
  name: 'privacymenu',
  aliases: ['privmenu'],
  description: 'Displays only the Privacy menu',
  run: async (context) => {
    const { client, m, pict } = context;
        await sendBotMenuImage(client, m, menuText, pict);
  }
};