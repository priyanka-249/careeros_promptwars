import { describe, expect, it } from 'vitest';
import { catalog, questions } from '../../src/data';
import { DEMO_TODAY } from '../../src/data/demo';
import { quickPlan } from '../../src/core/quickplan';
import { setTaskDone } from '../../src/core/checkin';
import { demoWithWeek } from '../helpers';

describe('quickPlan', () => {
  it('never exceeds the time given', () => {
    for (const minutes of [15, 30, 60, 120, 5]) {
      const { cards, spare } = quickPlan(demoWithWeek(), catalog, questions, minutes, DEMO_TODAY);
      const used = cards.reduce((n, c) => n + c.minutes, 0);
      expect(used + spare).toBe(minutes);
      expect(used).toBeLessThanOrEqual(minutes);
    }
  });

  it('puts the urgent deadline, the daily question and a quiz first', () => {
    const { cards } = quickPlan(demoWithWeek(), catalog, questions, 60, DEMO_TODAY);
    expect(cards.map((c) => c.kind).slice(0, 3)).toEqual(['apply', 'daily', 'quiz']);
    expect(cards[2]?.href).toBe('/practice/js');
    expect(cards[3]).toMatchObject({ kind: 'learn', minutes: 33, external: true });
  });

  it('skips the daily question once answered and done tasks', () => {
    let s = demoWithWeek();
    s = { ...s, dailyLog: [...s.dailyLog, { date: DEMO_TODAY, correct: true }] };
    s = setTaskDone(s, 'w3-apply-nptel-jan', true, DEMO_TODAY);
    const { cards } = quickPlan(s, catalog, questions, 120, DEMO_TODAY);
    expect(cards.some((c) => c.kind === 'daily' || c.kind === 'apply')).toBe(false);
    // 120 = quiz 10 + learn slice 60 + what's left for the build (50 of its 90-minute cap).
    expect(cards.map((c) => [c.kind, c.minutes])).toEqual([
      ['quiz', 10],
      ['learn', 60],
      ['build', 50],
    ]);
  });
});
