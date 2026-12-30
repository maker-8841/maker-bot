// MAKER-BOT uses Tanzania local time regardless of the hosting server timezone.
export const TANZANIA_TIME_ZONE = 'Africa/Dar_es_Salaam';

export function getTanzaniaHour(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TANZANIA_TIME_ZONE,
    hour: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date);
  return Number(parts.find(part => part.type === 'hour')?.value ?? 0);
}

export function getTanzaniaGreeting() {
  const hour = getTanzaniaHour();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  if (hour >= 17 && hour < 21) return 'Good evening';
  return 'Good night';
}

export function getTanzaniaTime() {
  return new Intl.DateTimeFormat('en-TZ', {
    timeZone: TANZANIA_TIME_ZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  }).format(new Date());
}

export function getTanzaniaDateTime() {
  return new Intl.DateTimeFormat('en-TZ', {
    timeZone: TANZANIA_TIME_ZONE,
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(new Date());
}
