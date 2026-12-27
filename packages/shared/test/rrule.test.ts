import { describe, expect, it } from 'vitest';
import { nextOccurrence, occurrences, parseRrule, type Repeat, toRrule } from '../src/index.js';

const r = (x: Partial<Repeat>): Repeat => ({ every: 'week', interval: 1, weekdays: [], nth: null, ...x });

describe('repetitions (ADR-092)', () => {
  it('writes and reads the RRULE', () => {
    for (const [x, rule] of [
      [r({ weekdays: [1, 3] }), 'FREQ=WEEKLY;BYDAY=MO,WE'],
      [r({ every: 'month', weekdays: [5], nth: -1 }), 'FREQ=MONTHLY;BYDAY=-1FR'],
      [r({ every: 'day', interval: 15 }), 'FREQ=DAILY;INTERVAL=15'],
    ] as const) {
      expect(toRrule(x)).toBe(rule);
      expect(parseRrule(rule)).toEqual(x);
    }
    expect(parseRrule('nada')).toBeNull();
  });

  it('knows the days', () => {
    const jan = ['2027-01-01', '2027-01-31'] as const;
    expect(occurrences('2027-01-04', r({ weekdays: [1], interval: 2 }), ...jan)).toEqual([
      '2027-01-04',
      '2027-01-18',
    ]);
    expect(
      occurrences('2027-01-01', r({ every: 'month', weekdays: [5], nth: -1 }), '2027-01-01', '2027-02-28'),
    ).toEqual(['2027-01-29', '2027-02-26']);
    // Day 31 is the last day of shorter months; February 29, the 28 of the other years.
    expect(nextOccurrence('2027-01-31', r({ every: 'month' }), '2027-02-01')).toBe('2027-02-28');
    expect(nextOccurrence('2028-02-29', r({ every: 'year' }), '2028-03-01')).toBe('2029-02-28');
    expect(nextOccurrence('2027-01-04', r({ weekdays: [1] }), '2027-01-04', ['2027-01-04'])).toBe(
      '2027-01-11',
    );
    expect(nextOccurrence('2027-01-04', null, '2027-01-05')).toBeNull();
  });
});
