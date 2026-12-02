import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, endOfMonth, formatShort, isISODate, nextWeekday, weekdayOf } from '../../src/core/date';

describe('date helpers', () => {
  it('knows 2026-12-04 is a Friday', () => {
    expect(weekdayOf('2026-12-04')).toBe(5);
    expect(formatShort('2026-11-30')).toBe('Mon 30 Nov');
  });

  it('counts days across month and year ends', () => {
    expect(daysBetween('2026-12-04', '2026-12-10')).toBe(6);
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
    expect(daysBetween('2026-12-10', '2026-12-04')).toBe(-6);
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04');
  });

  it('finds the next weekday, counting today', () => {
    expect(nextWeekday('2026-12-04', 3)).toBe('2026-12-09'); // Wed
    expect(nextWeekday('2026-12-04', 5)).toBe('2026-12-04'); // today
    expect(nextWeekday('2026-12-04', 0)).toBe('2026-12-06'); // Sun
  });

  it('finds the end of the month, including leap years', () => {
    expect(endOfMonth('2026-12-04')).toBe('2026-12-31');
    expect(endOfMonth('2028-02-10')).toBe('2028-02-29');
  });

  it('validates ISO dates', () => {
    expect(isISODate('2026-12-04')).toBe(true);
    expect(isISODate('2026-02-30')).toBe(false);
    expect(isISODate('nope')).toBe(false);
  });
});
