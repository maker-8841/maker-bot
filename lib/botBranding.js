import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BRAND_LOGO_PATH = path.join(__dirname, '..', 'public', 'maker-bot-logo.svg');
let cachedLogo = null;

export async function getBotBrandImage(fallback = null) {
  try {
    if (!cachedLogo) {
      if (!fs.existsSync(BRAND_LOGO_PATH)) throw new Error('Brand logo file not found');
      const svg = fs.readFileSync(BRAND_LOGO_PATH);
      cachedLogo = await sharp(svg, { density: 180 })
        .resize(768, 768, { fit: 'contain', background: '#071b20' })
        .jpeg({ quality: 90, mozjpeg: true })
        .toBuffer();
    }
    return cachedLogo;
  } catch (error) {
    console.error('[BOT BRANDING] Logo conversion failed:', error?.message || error);
    return Buffer.isBuffer(fallback) && fallback.length ? fallback : null;
  }
}
