import { daysInMonth, type IsoDate, toIso } from './dates.js';

export const EVERY_MONTHS = [1, 2, 3, 6, 12] as const;

/**
 * Due date number `k` (0 is the first) of a payment every `every` months from the month of `startsOn`. Day 31 is
 * the last day of shorter months. Same rule as wallet_due in SQL.
 */
export function dueDate(startsOn: IsoDate, day: number, every: number, k: number): IsoDate {
  const total = Number(startsOn.slice(0, 4)) * 12 + Number(startsOn.slice(5, 7)) - 1 + every * k;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  return toIso({ year, month, day: Math.min(day, daysInMonth(year, month)) });
}

/** First month (as its first day) in which day `day` has not passed yet. */
export function firstMonth(today: IsoDate, day: number): IsoDate {
  const month = `${today.slice(0, 8)}01`;
  return dueDate(month, day, 1, 0) >= today ? month : `${dueDate(month, 1, 1, 1).slice(0, 8)}01`;
}
