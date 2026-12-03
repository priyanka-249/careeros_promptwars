import { describe, expect, it } from 'vitest';
import { demoState, DEMO_TODAY } from '../../src/data/demo';
import { heatmap, streakInfo } from '../../src/core/streaks';
import { makeWeek } from '../helpers';

describe('streakInfo', () => {
  it('gives the demo student a 2-week streak with 1 freeze', () => {
    const s = demoState();
    const info = streakInfo(s.weeks, s.completionLog, DEMO_TODAY);
    expect(info).toMatchObject({ current: 2, freezesLeft: 1, badges: [2], freezeUsedLastWeek: false });
  });

  it('counts consecutive qualifying weeks', () => {
    const weeks = [makeWeek(1, 0.5), makeWeek(2, 0.9), makeWeek(3, 1)];
    expect(streakInfo(weeks, [], DEMO_TODAY).current).toBe(3);
  });

  it('keeps the streak with a freeze, then resets without one', () => {
    const withFreeze = streakInfo([makeWeek(1, 1), makeWeek(2, 1), makeWeek(3, 0.2)], [], DEMO_TODAY);
    expect(withFreeze).toMatchObject({ current: 2, freezesLeft: 0, freezeUsedLastWeek: true });

    const without = streakInfo([makeWeek(1, 1), makeWeek(2, 0.2), makeWeek(3, 0.2)], [], DEMO_TODAY);
    expect(without).toMatchObject({ current: 0, freezesLeft: 0, best: 1 });
  });

  it('counts a week with no check-in as failed, but not the open current week', () => {
    const lapsed = streakInfo([makeWeek(1, 1), makeWeek(2, 0, false), makeWeek(3, 1)], [], DEMO_TODAY);
    expect(lapsed).toMatchObject({ current: 2, freezesLeft: 0 });
    const open = streakInfo([makeWeek(1, 1), makeWeek(2, 0, false)], [], DEMO_TODAY);
    expect(open).toMatchObject({ current: 1, freezesLeft: 1 });
  });

  it('earns a freeze every 4 qualifying weeks, banking at most 1', () => {
    const weeks = [makeWeek(1, 0), ...[2, 3, 4, 5].map((i) => makeWeek(i, 1))];
    const info = streakInfo(weeks, [], DEMO_TODAY);
    expect(info).toMatchObject({ current: 4, freezesLeft: 1, badges: [2, 4] });
    const many = streakInfo(
      [1, 2, 3, 4, 5, 6, 7, 8].map((i) => makeWeek(i, 1)),
      [],
      DEMO_TODAY,
    );
    expect(many).toMatchObject({ current: 8, freezesLeft: 1, badges: [2, 4, 8] });
  });

  it('returns an 84-day heatmap ending today', () => {
    const cells = heatmap(['2026-12-04', '2026-12-04', '2026-11-30', '2020-01-01'], DEMO_TODAY);
    expect(cells).toHaveLength(84);
    expect(cells.at(-1)).toEqual({ date: '2026-12-04', count: 2 });
    expect(cells.find((c) => c.date === '2026-11-30')?.count).toBe(1);
    expect(cells.reduce((n, c) => n + c.count, 0)).toBe(3);
  });
});
