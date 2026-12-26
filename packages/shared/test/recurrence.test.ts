import { describe, expect, it } from 'vitest';
import { dueDate, firstMonth } from '../src/recurrence.js';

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
  it('starts in the month in which the day has not passed', () => {
    expect(firstMonth('2026-12-26', 5)).toBe('2027-01-01');
    expect(firstMonth('2026-12-26', 26)).toBe('2026-12-01');
    expect(firstMonth('2027-02-28', 31)).toBe('2027-02-01');
  });
});
