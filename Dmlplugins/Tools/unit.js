import { sendInteractive } from '../../lib/sendInteractive.js';

const units = {
  km: ['length', 1000], m: ['length', 1], cm: ['length', 0.01], mm: ['length', 0.001], mi: ['length', 1609.344], ft: ['length', 0.3048], in: ['length', 0.0254],
  kg: ['mass', 1000], g: ['mass', 1], mg: ['mass', 0.001], lb: ['mass', 453.59237], oz: ['mass', 28.349523125],
  l: ['volume', 1], ml: ['volume', 0.001], gal: ['volume', 3.785411784]
};

export default {
  name: 'unit',
  aliases: ['convert', 'unitconvert', 'measure'],
  description: 'Convert common length, weight and volume units',
  run: async ({ client, m, text, prefix }) => {
    const parts = String(text || '').trim().toLowerCase().split(/\\s+/u);
    if (parts.length !== 3) return sendInteractive(client, m, `📏 *UNIT CONVERTER*\\nUsage: ${prefix}unit 5 km mi\\nUnits: km m cm mm mi ft in | kg g mg lb oz | l ml gal | c f`);
    const amount = Number(parts[0]), from = parts[1], to = parts[2];
    if (!Number.isFinite(amount)) return sendInteractive(client, m, 'Enter a valid number.');
    let result, label;
    if (['c','f'].includes(from) && ['c','f'].includes(to)) {
      result = from === to ? amount : from === 'c' ? amount * 9 / 5 + 32 : (amount - 32) * 5 / 9;
      label = 'temperature';
    } else {
      const a = units[from], b = units[to];
      if (!a || !b || a[0] !== b[0]) return sendInteractive(client, m, 'Those units cannot be converted. Use matching unit types from the help list.');
      result = amount * a[1] / b[1]; label = a[0];
    }
    return sendInteractive(client, m, `📏 *UNIT CONVERSION*\\n\\n${amount} ${from} = *${Number(result.toPrecision(10)).toLocaleString('en-US')} ${to}*\\nType: ${label}`);
  }
};