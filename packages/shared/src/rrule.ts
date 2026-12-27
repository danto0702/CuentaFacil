import { addDays, daysInMonth, type IsoDate, parseIso } from './dates.js';

/** What a person says: «cada lunes», «el último viernes de cada mes», «cada 15 días». Stored as RRULE (RFC 5545). */
export interface Repeat {
  every: 'day' | 'week' | 'month' | 'year';
  interval: number;
  /** 1 Monday … 7 Sunday. Weekly: the days; monthly: with `nth`. */
  weekdays: number[];
  /** Monthly: which one of the month, -1 the last; null: by day of the month. */
  nth: number | null;
}

const DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
const FREQ = { day: 'DAILY', week: 'WEEKLY', month: 'MONTHLY', year: 'YEARLY' } as const;

export const weekday = (d: IsoDate): number => new Date(`${d}T12:00:00Z`).getUTCDay() || 7;
const epochDay = (d: IsoDate) => Math.round(Date.parse(`${d}T00:00:00Z`) / 86_400_000);

export function toRrule(r: Repeat): string {
  const by = r.weekdays.map((w) => `${r.every === 'month' && r.nth ? r.nth : ''}${DAYS[w - 1]}`);
  return [
    `FREQ=${FREQ[r.every]}`,
    ...(r.interval > 1 ? [`INTERVAL=${r.interval}`] : []),
    ...(by.length ? [`BYDAY=${by.join(',')}`] : []),
  ].join(';');
}

export function parseRrule(rule: string): Repeat | null {
  const p = Object.fromEntries(rule.split(';').map((x) => x.split('=')));
  const every = (Object.keys(FREQ) as Repeat['every'][]).find((k) => FREQ[k] === p.FREQ);
  if (!every) return null;
  const by = [...String(p.BYDAY ?? '').matchAll(/(-?\d)?(MO|TU|WE|TH|FR|SA|SU)/g)];
  return {
    every,
    interval: Math.max(1, Number(p.INTERVAL ?? 1) || 1),
    weekdays: by.map((m) => DAYS.indexOf(m[2]!) + 1),
    nth: by[0]?.[1] ? Number(by[0][1]) : null,
  };
}

/** Whether something that starts on `start` happens on `d`. Day 29–31 is the last day of shorter months. */
export function happensOn(start: IsoDate, repeat: Repeat | null, d: IsoDate): boolean {
  if (d < start) return false;
  if (!repeat) return d === start;
  const a = parseIso(start);
  const b = parseIso(d);
  const months = (b.year - a.year) * 12 + b.month - a.month;
  if (repeat.every === 'day') return (epochDay(d) - epochDay(start)) % repeat.interval === 0;
  if (repeat.every === 'week') {
    const days = repeat.weekdays.length ? repeat.weekdays : [weekday(start)];
    const monday = (x: IsoDate) => epochDay(x) - weekday(x) + 1;
    return days.includes(weekday(d)) && ((monday(d) - monday(start)) / 7) % repeat.interval === 0;
  }
  const size = daysInMonth(b.year, b.month);
  if (months % (repeat.interval * (repeat.every === 'year' ? 12 : 1)) !== 0) return false;
  if (repeat.every === 'month' && repeat.nth && repeat.weekdays.length) {
    if (!repeat.weekdays.includes(weekday(d))) return false;
    return repeat.nth > 0 ? Math.ceil(b.day / 7) === repeat.nth : b.day > size - 7;
  }
  return b.day === Math.min(a.day, size);
}

/** Days between two dates (both included) in which it happens. */
export function occurrences(start: IsoDate, repeat: Repeat | null, from: IsoDate, to: IsoDate): IsoDate[] {
  const out: IsoDate[] = [];
  for (let d = from > start ? from : start; d <= to; d = addDays(d, 1))
    if (happensOn(start, repeat, d)) out.push(d);
  return out;
}

/** First day from `from` on; null when there is none in the next years. */
export function nextOccurrence(
  start: IsoDate,
  repeat: Repeat | null,
  from: IsoDate,
  except: readonly IsoDate[] = [],
): IsoDate | null {
  let d = from > start ? from : start;
  // Two leap periods: enough for «cada año» with an interval, and it always ends.
  for (let i = 0; i < 3000; i++, d = addDays(d, 1)) {
    if (happensOn(start, repeat, d) && !except.includes(d)) return d;
    if (!repeat && d >= start) return null;
  }
  return null;
}
