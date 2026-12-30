import { sendInteractive } from '../../lib/sendInteractive.js';

export default {
  name: 'age',
  aliases: ['myage', 'agecalc', 'umri'],
  description: 'Calculate age from a date of birth',
  run: async ({ client, m, text, prefix }) => {
    const value = String(text || '').trim();
    if (!/^\\d{4}-\\d{2}-\\d{2}$/u.test(value)) return sendInteractive(client, m, `🎂 *AGE CALCULATOR*\\nUsage: ${prefix}age YYYY-MM-DD\\nExample: ${prefix}age 2000-05-21`);
    const [year, month, day] = value.split('-').map(Number);
    const dob = new Date(Date.UTC(year, month - 1, day));
    const now = new Date();
    if (dob.getUTCFullYear() !== year || dob.getUTCMonth() !== month - 1 || dob.getUTCDate() !== day || dob > now || year < 1900) {
      return sendInteractive(client, m, 'Please enter a valid date of birth that is not in the future.');
    }
    let years = now.getUTCFullYear() - year;
    let months = now.getUTCMonth() - (month - 1);
    let days = now.getUTCDate() - day;
    if (days < 0) { months--; days += new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0)).getUTCDate(); }
    if (months < 0) { years--; months += 12; }
    const next = new Date(Date.UTC(now.getUTCFullYear(), month - 1, day));
    if (next <= now) next.setUTCFullYear(next.getUTCFullYear() + 1);
    const daysLeft = Math.ceil((next - now) / 86400000);
    return sendInteractive(client, m, `🎂 *AGE RESULT*\\n\\nDate of birth: ${value}\\nAge: *${years} years, ${months} months, ${days} days*\\nDays until next birthday: ${daysLeft}`);
  }
};