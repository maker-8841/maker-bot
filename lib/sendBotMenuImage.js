import { getBotBrandImage } from './botBranding.js';

export async function sendBotMenuImage(client, m, caption, fallbackImage = null) {
  const image = await getBotBrandImage(fallbackImage);
  if (image && Buffer.isBuffer(image) && image.length > 0) {
    try {
      return await client.sendMessage(m.chat, { image, caption });
    } catch (error) {
      console.error('[BOT MENU IMAGE] Image delivery failed; sending text:', error?.message || error);
    }
  }
  return client.sendMessage(m.chat, { text: caption });
}
