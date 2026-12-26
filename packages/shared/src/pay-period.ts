import { addDays, type IsoDate, MONTHS_ES } from './dates.js';

/** «2026-12»: the month in which a period starts. */
export type PeriodKey = string;

export interface PayPeriod {
  key: PeriodKey;
  from: IsoDate;
  to: IsoDate;
  /** «diciembre de 2026», or «15 dic – 14 ene» when it runs from payday to payday. */
  label: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function shiftPeriod(key: PeriodKey, months: number): PeriodKey {
  const total = Number(key.slice(0, 4)) * 12 + Number(key.slice(5, 7)) - 1 + months;
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`;
}

/** Period starting on `startDay` (1–28) of the month `key`. Day 1 is the calendar month. */
export function payPeriod(key: PeriodKey, startDay = 1): PayPeriod {
  const day = Math.min(28, Math.max(1, Math.trunc(startDay) || 1));
  const from = `${key}-${pad(day)}`;
  const to = addDays(`${shiftPeriod(key, 1)}-${pad(day)}`, -1);
  const month = (d: IsoDate) => MONTHS_ES[Number(d.slice(5, 7)) - 1]!.toLowerCase();
  const short = (d: IsoDate) => `${Number(d.slice(8, 10))} ${month(d).slice(0, 3)}`;
  return {
    key,
    from,
    to,
    label: day === 1 ? `${month(from)} de ${key.slice(0, 4)}` : `${short(from)} – ${short(to)}`,
  };
}

/** The period a date belongs to. */
export function periodKeyOf(date: IsoDate, startDay = 1): PeriodKey {
  const key = date.slice(0, 7);
  return Number(date.slice(8, 10)) >= Math.min(28, Math.max(1, startDay)) ? key : shiftPeriod(key, -1);
}
