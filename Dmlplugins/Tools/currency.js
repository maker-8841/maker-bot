import axios from 'axios';
import { sendInteractive } from '../../lib/sendInteractive.js';

export default {
  name: 'currency',
  aliases: ['convertcurrency', 'fx', 'exchange'],
  description: 'Convert currencies using current reference exchange rates',
  run: async ({ client, m, text, prefix }) => {
    const parts = String(text || '').trim().toUpperCase().split(/\\s+/u);
    if (parts.length !== 3) return sendInteractive(client, m, `💱 *CURRENCY CONVERTER*\\nUsage: ${prefix}currency 100 USD TZS\\nExample: ${prefix}currency 25000 TZS USD`);
    const amount = Number(parts[0]), from = parts[1], to = parts[2];
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1e12 || !/^[A-Z]{3}$/u.test(from) || !/^[A-Z]{3}$/u.test(to)) {
      return sendInteractive(client, m, 'Invalid amount or currency code. Example: .currency 100 USD TZS');
    }
    try {
      const { data } = await axios.get(`https://open.er-api.com/v6/latest/${encodeURIComponent(from)}`, { timeout: 10000 });
      const rate = data?.rates?.[to];
      if (data?.result !== 'success' || !Number.isFinite(rate)) throw new Error('Unsupported currency');
      const converted = amount * rate;
      return sendInteractive(client, m, `💱 *CURRENCY CONVERSION*\\n\\n${amount.toLocaleString('en-US')} ${from} = *${converted.toLocaleString('en-US', { maximumFractionDigits: 4 })} ${to}*\\nRate: 1 ${from} = ${rate} ${to}\\nUpdated: ${data.time_last_update_utc || 'latest available'}\\n\\n_Note: Indicative market rate; provider/bank charges may differ._`);
    } catch {
      return sendInteractive(client, m, 'Could not get that exchange rate. Check the currency codes and try again.');
    }
  }
};