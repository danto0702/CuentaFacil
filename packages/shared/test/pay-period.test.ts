import { describe, expect, it } from 'vitest';
import { payPeriod, periodKeyOf, shiftPeriod } from '../src/pay-period.js';

describe('pay periods (ADR-080)', () => {
  it('day 1 is the calendar month', () => {
    expect(payPeriod('2026-12')).toEqual({
      key: '2026-12',
      from: '2026-12-01',
      to: '2026-12-31',
      label: 'diciembre de 2026',
    });
    expect(payPeriod('2028-02').to).toBe('2028-02-29');
  });
  it('from payday to payday, across the year', () => {
    expect(payPeriod('2026-12', 15)).toMatchObject({
      from: '2026-12-15',
      to: '2027-01-14',
      label: '15 dic – 14 ene',
    });
  });
  it('finds the period of a date and moves between them', () => {
    expect(periodKeyOf('2026-12-14', 15)).toBe('2026-11');
    expect(periodKeyOf('2026-12-15', 15)).toBe('2026-12');
    expect(periodKeyOf('2027-01-03', 15)).toBe('2026-12');
    expect(shiftPeriod('2027-01', -1)).toBe('2026-12');
    expect(shiftPeriod('2026-12', 1)).toBe('2027-01');
  });
});
