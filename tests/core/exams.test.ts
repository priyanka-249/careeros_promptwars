import { describe, expect, it } from 'vitest';
import { examInWeek, MAX_EXAM_DATES, normalizeExamDates } from '../../src/core/exams';
import { addDays } from '../../src/core/date';

const today = '2026-12-04';

describe('normalizeExamDates', () => {
  it('keeps valid, unique dates from today on, sorted', () => {
    const dates = ['2026-12-20', 'not-a-date', '2026-12-01', '2026-12-10', '2026-12-20', today];
    expect(normalizeExamDates(dates, today)).toEqual([today, '2026-12-10', '2026-12-20']);
  });

  it(`keeps at most ${MAX_EXAM_DATES} dates`, () => {
    const many = Array.from({ length: 15 }, (_, i) => addDays(today, i));
    expect(normalizeExamDates(many, today)).toHaveLength(MAX_EXAM_DATES);
  });
});

describe('examInWeek', () => {
  it('finds the first exam in the 7 days from the week start', () => {
    expect(examInWeek(['2026-12-20', '2026-12-08'], today)).toBe('2026-12-08');
    expect(examInWeek([addDays(today, 6)], today)).toBe(addDays(today, 6));
  });

  it('ignores exams before the week or 7+ days after it starts', () => {
    expect(examInWeek([addDays(today, -1), addDays(today, 7)], today)).toBeNull();
    expect(examInWeek([], today)).toBeNull();
  });
});
