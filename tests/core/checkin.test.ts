import { describe, expect, it } from 'vitest';
import { catalog } from '../../src/data';
import { demoState, DEMO_TODAY } from '../../src/data/demo';
import { buildWeek, nextLoadFactor, weekCompletion } from '../../src/core/planner';
import { acceptWeek, applyCheckIn, checkInDue, setTaskDone } from '../../src/core/checkin';
import { addDays } from '../../src/core/date';
import type { TaskStatus } from '../../src/core/types';
import { makeProfile, makeState, plannedHours, runWeek } from '../helpers';

describe('applyCheckIn', () => {
  const start = () => {
    const s = demoState();
    return acceptWeek(s, buildWeek(s, catalog, DEMO_TODAY).week);
  };

  it('computes hours-weighted completion with partial as half', () => {
    const s = start();
    const after = applyCheckIn(
      s,
      { 'w3-apply-nptel-jan': 'done', 'w3-learn-js': 'partial', 'w3-build-notes-app#1': 'missed' },
      catalog,
      '2026-12-11',
    );
    expect(after.weeks.at(-1)).toMatchObject({ checkedIn: true, completion: 0.36 });
    expect(weekCompletion([])).toBe(0);
  });

  it('raises the load at ≥ 0.8, lowers it below 0.5, and clamps to 0.5–1.2', () => {
    expect(nextLoadFactor(1, 0.8)).toBe(1.1);
    expect(nextLoadFactor(1.1, 1)).toBe(1.2);
    expect(nextLoadFactor(1.2, 1)).toBe(1.2);
    expect(nextLoadFactor(1, 0.6)).toBe(1);
    expect(nextLoadFactor(1, 0.4)).toBe(0.75);
    expect(nextLoadFactor(0.6, 0)).toBe(0.5);
  });

  it('raises a skill level when its learn task is done, not when partial', () => {
    const s = start();
    const done = applyCheckIn(s, { 'w3-learn-js': 'done' }, catalog, '2026-12-11');
    expect(done.profile!.skills.js).toBe(2);
    const partial = applyCheckIn(s, { 'w3-learn-js': 'partial' }, catalog, '2026-12-11');
    expect(partial.profile!.skills.js).toBe(1);
  });

  it('advances the project milestone on a done build task', () => {
    const after = applyCheckIn(start(), { 'w3-build-notes-app#1': 'done' }, catalog, '2026-12-11');
    expect(after.nextMilestone).toBe(2);
  });

  it('picks the next project when one finishes', () => {
    let s = makeState({ profile: makeProfile({ hoursPerWeek: 20 }) });
    let today = DEMO_TODAY;
    for (let i = 0; i < 4; i++) {
      s = runWeek(s, today, () => 'done');
      today = addDays(today, 7);
    }
    expect(s.finishedProjects).toEqual(['notes-app']);
    expect(s.activeProjectId).not.toBe('notes-app');
    expect(s.nextMilestone).toBe(0);
  });

  it('logs completion dates and grows the streak (demo: 2 → 3)', () => {
    const s = start();
    const all = Object.fromEntries(s.weeks.at(-1)!.tasks.map((t) => [t.id, 'done' as TaskStatus]));
    const after = applyCheckIn(s, all, catalog, '2026-12-11');
    expect(after.completionLog.filter((d) => d === '2026-12-11')).toHaveLength(3);
    expect(after.loadFactor).toBe(1.2);
    const next = buildWeek(after, catalog, '2026-12-11');
    expect(next.week.capacity).toBe(7);
    expect(next.week.tasks.length).toBeGreaterThan(0);
  });

  it('ignores a second check-in of the same week', () => {
    const s = applyCheckIn(start(), {}, catalog, '2026-12-11');
    expect(applyCheckIn(s, {}, catalog, '2026-12-11')).toBe(s);
  });
});

describe('setTaskDone and checkInDue', () => {
  it('ticks a task and logs the day, and unticks it', () => {
    const s0 = demoState();
    const s = acceptWeek(s0, buildWeek(s0, catalog, DEMO_TODAY).week);
    const ticked = setTaskDone(s, 'w3-learn-js', true, '2026-12-05');
    expect(ticked.weeks.at(-1)!.tasks[1]?.status).toBe('done');
    expect(ticked.completionLog.at(-1)).toBe('2026-12-05');
    const unticked = setTaskDone(ticked, 'w3-learn-js', false, '2026-12-05');
    expect(unticked.completionLog).toEqual(s.completionLog);
    expect(plannedHours(unticked)).toBe(7);
  });

  it('is due after 7 days', () => {
    const s0 = demoState();
    const s = acceptWeek(s0, buildWeek(s0, catalog, DEMO_TODAY).week);
    expect(checkInDue(s, '2026-12-10')).toBe(false);
    expect(checkInDue(s, '2026-12-11')).toBe(true);
  });
});
