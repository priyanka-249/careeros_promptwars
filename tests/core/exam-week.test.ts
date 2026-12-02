import { describe, expect, it } from 'vitest';
import { catalog } from '../../src/data';
import { demoState, DEMO_TODAY } from '../../src/data/demo';
import { buildWeek, EXAM_HOURS } from '../../src/core/planner';
import { acceptWeek, applyCheckIn, closeLapsedWeek } from '../../src/core/checkin';
import { streakInfo } from '../../src/core/streaks';
import { addDays } from '../../src/core/date';
import { makeProfile, makeState, makeWeek } from '../helpers';

const examPlan = () => buildWeek(demoState(), catalog, DEMO_TODAY, { exam: true });

describe('exam week: planning', () => {
  it('plans one task of at most 1 h and marks the week', () => {
    const { week, changes } = examPlan();
    expect(week.exam).toBe(true);
    expect(week.capacity).toBe(EXAM_HOURS);
    expect(week.tasks).toHaveLength(1);
    expect(week.tasks[0]!.hours).toBeLessThanOrEqual(EXAM_HOURS);
    expect(changes[0]).toMatch(/^Exam week/);
    expect(changes.join(' ')).toMatch(/streak is paused, not broken/);
  });

  it('keeps a deadline that closes this week, since it cannot wait', () => {
    // Demo week 3: the NPTEL enrolment closes in 6 days.
    expect(examPlan().week.tasks.map((t) => [t.refId, t.hours])).toEqual([['nptel-jan', 1]]);
  });

  it('otherwise keeps the first task of the normal plan, cut to a 1 h slice', () => {
    const state = makeState({ profile: makeProfile({ hoursPerWeek: 8 }) });
    // Find a day with no urgent deadline, so the normal plan starts with a learn task.
    const today = Array.from({ length: 120 }, (_, i) => addDays(DEMO_TODAY, i)).find(
      (d) => buildWeek(state, catalog, d).week.tasks[0]?.kind === 'learn',
    );
    expect(today).toBeDefined();
    const normal = buildWeek(state, catalog, today!).week.tasks[0]!;
    const exam = buildWeek(state, catalog, today!, { exam: true }).week.tasks;
    expect(normal.hours).toBeGreaterThan(EXAM_HOURS);
    expect(exam).toHaveLength(1);
    expect(exam[0]).toMatchObject({ refId: normal.refId, kind: 'learn', hours: EXAM_HOURS });
    expect(exam[0]!.title).toBe(`${normal.title} (exam-week slice)`);
  });

  it('says how many tasks wait until after exams', () => {
    const { changes } = examPlan();
    const normalCount = buildWeek(demoState(), catalog, DEMO_TODAY).week.tasks.length;
    expect(changes).toContain(`${normalCount - 1} other tasks wait until after exams.`);
  });
});

describe('exam week: check-in and streak', () => {
  const accepted = () => acceptWeek(demoState(), examPlan().week);

  it('leaves the load unchanged at check-in, even with nothing done', () => {
    const s = accepted();
    expect(applyCheckIn(s, {}, catalog, addDays(DEMO_TODAY, 7)).loadFactor).toBe(s.loadFactor);
  });

  it('leaves the load unchanged when the week lapses', () => {
    const s = accepted();
    const { state, lapsed } = closeLapsedWeek(s, addDays(DEMO_TODAY, 14));
    expect(lapsed).toBe(true);
    expect(state.loadFactor).toBe(s.loadFactor);
  });

  it('pauses the streak: it neither counts nor spends a freeze', () => {
    const exam = { ...makeWeek(3, 0), exam: true };
    const info = streakInfo([makeWeek(1, 1), makeWeek(2, 1), exam, makeWeek(4, 1)], [], DEMO_TODAY);
    expect(info.current).toBe(3);
    expect(info.freezesLeft).toBe(1);
    expect(info.freezeUsedLastWeek).toBe(false);
  });

  it('also pauses the streak when the exam week was never checked in', () => {
    const exam = { ...makeWeek(3, 0, false), exam: true };
    const info = streakInfo([makeWeek(1, 1), makeWeek(2, 1), exam, makeWeek(4, 1)], [], DEMO_TODAY);
    expect(info.current).toBe(3);
    expect(info.freezesLeft).toBe(1);
  });

  it('goes back to the normal load the week after', () => {
    const after = applyCheckIn(accepted(), {}, catalog, addDays(DEMO_TODAY, 7));
    const next = buildWeek(after, catalog, addDays(DEMO_TODAY, 7));
    expect(next.week.exam).toBeUndefined();
    expect(next.week.capacity).toBe(buildWeek(demoState(), catalog, DEMO_TODAY).week.capacity);
    expect(next.changes[0]).toBe(`Exams are over, so you're back to ${next.week.capacity} h.`);
  });
});
