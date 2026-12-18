// How the club's Events page shows an event's date and tag.

// Events take place in the Alps and are entered in Swiss time (a full-day
// event starts at 00:00 Zurich). Showing them in the visitor's own time zone
// moved the day: 00:00 in Zurich is still the day before in the Americas.
const SWISS = 'Europe/Zurich';

export function parseDate(dateStr: string) {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) {
    return { day: '?' as const, month: '?', year: '' as const, full: dateStr, short: dateStr };
  }
  const part = (opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-US', { timeZone: SWISS, ...opts }).format(date);
  const day = Number(part({ day: 'numeric' }));
  const year = Number(part({ year: 'numeric' }));
  return {
    day,
    month: part({ month: 'short' }).toUpperCase(),
    year,
    full: part({ weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
    short: `${day} ${part({ month: 'long' })} ${year}`,
  };
}

export function getTagLabel(tag: string, tFn: (key: string) => string) {
  const lower = tag?.toLowerCase() || '';
  if (lower.replace(/[\s_-]+/g, '').includes('testday')) return tFn('events.tag.testDays');
  if (lower.includes('demo')) return tFn('events.tag.demoDay');
  if (lower.includes('factory')) return tFn('events.tag.factoryInviteOnly');
  if (lower.includes('partner')) return tFn('events.tag.partnerEvent');
  if (lower.includes('community')) return tFn('events.tag.community');
  // Any other tag the team types in the admin, e.g. "ski-tour" → "SKI TOUR".
  return tag ? tag.replace(/[-_]+/g, ' ').trim().toUpperCase() : tFn('events.tag.fallback');
}
