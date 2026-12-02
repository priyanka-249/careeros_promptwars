import { describe, expect, it } from 'vitest';
import { catalog } from '../../src/data';
import { demoState, DEMO_TODAY } from '../../src/data/demo';
import { buildWeek, capacityFor, pickProject, swapTask } from '../../src/core/planner';
import { acceptWeek, applyCheckIn, closeLapsedWeek } from '../../src/core/checkin';
import { addDays } from '../../src/core/date';
import { findRole } from '../../src/core/lookup';
import { makeProfile, makeState, runWeek } from '../helpers';

describe('buildWeek', () => {
  it('GOLDEN: produces exactly the week-3 plan for the demo student', () => {
    const { week, changes } = buildWeek(demoState(), catalog, DEMO_TODAY);
    expect(week.index).toBe(3);
    expect(week.capacity).toBe(7);
    expect(week.tasks.map((t) => [t.kind, t.refId, t.hours])).toEqual([
      ['apply', 'nptel-jan', 1],
      ['learn', 'js', 3],
      ['build', 'notes-app#1', 3],
    ]);
    expect(week.tasks[0]?.reason).toBe("Closes in 6 days and you're eligible");
    expect(week.tasks[1]?.reason).toBe('Biggest gap for Frontend Developer');
    expect(week.tasks[2]?.title).toBe('Build: Add/edit/delete notes');
    expect(week.tasks.reduce((n, t) => n + t.hours, 0)).toBe(7);
    // Git (learn #2, 3 h) didn't fit, and the change list says so.
    expect(week.tasks.some((t) => t.refId === 'git')).toBe(false);
    expect(changes.some((c) => c.startsWith('Git & GitHub (3 h) didn'))).toBe(true);
    expect(changes[0]).toMatch(/You finished 3 of 3 tasks \(100%\), so I raised this week to 7 h/);
  });

  it('never exceeds capacity, across many profiles', () => {
    for (const hoursPerWeek of [2, 3, 5, 8, 13, 20]) {
      for (const lf of [0.5, 1, 1.2]) {
        const state = makeState({ profile: makeProfile({ hoursPerWeek }), loadFactor: lf });
        const { week } = buildWeek(state, catalog, DEMO_TODAY);
        expect(week.tasks.reduce((n, t) => n + t.hours, 0)).toBeLessThanOrEqual(week.capacity);
        expect(week.capacity).toBe(capacityFor(state.profile!, lf));
      }
    }
  });

  it('enforces a 2-hour minimum capacity', () => {
    expect(capacityFor(makeProfile({ hoursPerWeek: 2 }), 0.5)).toBe(2);
  });

  it('puts a ≤ 7-day one-off deadline first', () => {
    const { week } = buildWeek(makeState(), catalog, DEMO_TODAY);
    expect(week.tasks[0]).toMatchObject({ kind: 'apply', refId: 'nptel-jan' });
  });

  it('mixes learning and building', () => {
    const { week } = buildWeek(makeState({ profile: makeProfile({ hoursPerWeek: 10 }) }), catalog, DEMO_TODAY);
    const kinds = week.tasks.map((t) => t.kind);
    expect(kinds).toContain('learn');
    expect(kinds).toContain('build');
  });

  it('uses at most one task per skill and per opportunity', () => {
    const { week } = buildWeek(makeState({ profile: makeProfile({ hoursPerWeek: 20 }) }), catalog, DEMO_TODAY);
    const keys = week.tasks.map((t) => `${t.kind}:${t.refId}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('with an empty gap, plans build and apply only', () => {
    const role = findRole(catalog, 'frontend')!;
    const skills = Object.fromEntries(role.skills.map((s) => [s.id, s.need]));
    const { week } = buildWeek(makeState({ profile: makeProfile({ skills }) }), catalog, DEMO_TODAY);
    expect(week.tasks.map((t) => t.kind).sort()).toEqual(['apply', 'build']);
  });

  it('does not let a recurring contest take the urgent slot', () => {
    // Only recurring opportunities: CodeChef is 5 days out but must not be "urgent".
    const recurringOnly = { ...catalog, opportunities: catalog.opportunities.filter((o) => o.recurring) };
    const state = makeState({ profile: makeProfile({ hoursPerWeek: 10, skills: { dsa: 2 } }) });
    const { week } = buildWeek(state, recurringOnly, DEMO_TODAY);
    expect(week.tasks[0]?.kind).not.toBe('apply');
    // …but it may still fill the non-urgent apply slot at the end.
    expect(week.tasks.at(-1)).toMatchObject({ kind: 'apply', refId: 'leetcode-weekly' });
  });

  it('carries a missed task once, then shrinks it', () => {
    let state = makeState({ profile: makeProfile({ hoursPerWeek: 8 }) });
    const day1 = '2026-12-11';
    state = runWeek(state, day1, (k) => (k === 'build' ? 'missed' : 'done'));
    const w2 = buildWeek(state, catalog, addDays(day1, 7));
    const carried = w2.week.tasks.find((t) => t.kind === 'build')!;
    expect(carried).toMatchObject({ carriedOver: 1, hours: 3, reason: 'Carried over from last week' });
    expect(w2.week.tasks[0]).toBe(carried);

    state = applyCheckIn(acceptWeek(state, w2.week), { [carried.id]: 'missed' }, catalog, addDays(day1, 14));
    const w3 = buildWeek(state, catalog, addDays(day1, 14));
    const shrunk = w3.week.tasks.find((t) => t.kind === 'build')!;
    expect(shrunk).toMatchObject({ carriedOver: 2, hours: 1.5, reason: "Made smaller so it's doable" });
    expect(shrunk.title).toContain('(first half)');
    expect(w3.week.tasks.filter((t) => t.kind === 'build')).toHaveLength(1);
  });

  it('treats a week with no check-in as all missed', () => {
    const base = makeState({ profile: makeProfile({ hoursPerWeek: 8 }) });
    const { week } = buildWeek(base, catalog, '2026-12-11');
    const s = acceptWeek(base, week);
    const { state: lapsed, lapsed: did } = closeLapsedWeek(s, '2026-12-25');
    expect(did).toBe(true);
    expect(lapsed.loadFactor).toBe(0.75);
    const next = buildWeek(lapsed, catalog, '2026-12-25');
    expect(next.changes[0]).toMatch(/didn't check in/);
    expect(next.week.tasks.some((t) => t.carriedOver === 1)).toBe(true);
  });

  it('does not repeat an opportunity already applied to', () => {
    let state = makeState();
    state = runWeek(state, DEMO_TODAY, () => 'done');
    const { week } = buildWeek(state, catalog, '2026-12-08');
    expect(week.tasks.some((t) => t.refId === 'nptel-jan')).toBe(false);
  });

  it('starts with a first-week note', () => {
    expect(buildWeek(makeState(), catalog, DEMO_TODAY).changes[0]).toMatch(/first week/);
  });

  it('throws without a profile or role', () => {
    expect(() => buildWeek(makeState({ profile: null }), catalog, DEMO_TODAY)).toThrow();
  });
});

describe('swapTask', () => {
  it('replaces a task with the next candidate that fits', () => {
    const state = demoState();
    const { week } = buildWeek(state, catalog, DEMO_TODAY);
    const swapped = swapTask(state, week, 'w3-learn-js', catalog, DEMO_TODAY);
    expect(swapped.tasks).toHaveLength(3);
    expect(swapped.tasks[1]).toMatchObject({ kind: 'learn', refId: 'git' });
    expect(swapped.tasks.reduce((n, t) => n + t.hours, 0)).toBeLessThanOrEqual(week.capacity);
  });

  it('returns the week unchanged for an unknown task', () => {
    const state = demoState();
    const { week } = buildWeek(state, catalog, DEMO_TODAY);
    expect(swapTask(state, week, 'nope', catalog, DEMO_TODAY)).toBe(week);
  });
});

describe('pickProject', () => {
  it('chooses notes-app for the demo student', () => {
    const s = demoState();
    expect(pickProject(s.profile!, findRole(catalog, 'frontend')!, catalog)).toBe('notes-app');
  });

  it('excludes finished projects', () => {
    const s = demoState();
    expect(pickProject(s.profile!, findRole(catalog, 'frontend')!, catalog, ['notes-app'])).toBe('portfolio');
  });
});
