import { describe, expect, it } from 'vitest';
import { dueDate, firstMonth, monthlySaving } from '../src/recurrence.js';

describe('recurring due dates (ADR-081)', () => {
  it('keeps the day, and the last day in short months', () => {
    expect([0, 1, 2].map((k) => dueDate('2027-01-01', 31, 1, k))).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
    ]);
    expect(dueDate('2026-11-01', 5, 3, 1)).toBe('2027-02-05');
    expect(dueDate('2026-12-01', 5, 12, 1)).toBe('2027-12-05');
  });
  it('says how much to save each month', () => {
    expect(monthlySaving(3_000_000, '2026-12-26', '2027-06-01')).toBe(500_000);
    expect(monthlySaving(100_000, '2026-12-01', '2026-12-30')).toBe(100_000);
    expect(monthlySaving(1_000_000, '2026-12-26', '2027-03-15')).toBe(334_000);
    expect(monthlySaving(1_000_000, '2026-12-26', null)).toBeNull();
    expect(monthlySaving(1_000_000, '2026-12-26', '2026-12-01')).toBeNull();
    expect(monthlySaving(0, '2026-12-26', '2027-03-15')).toBeNull();
  });
  it('starts in the month in which the day has not passed', () => {
    expect(firstMonth('2026-12-26', 5)).toBe('2027-01-01');
    expect(firstMonth('2026-12-26', 26)).toBe('2026-12-01');
    expect(firstMonth('2027-02-28', 31)).toBe('2027-02-01');
  });
});
