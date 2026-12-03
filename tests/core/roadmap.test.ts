import { describe, expect, it } from 'vitest';
import { buildRoadmap, TARGET_PROJECTS } from '../../src/core/roadmap';
import { findRole } from '../../src/core/lookup';
import { catalog } from '../../src/data';
import { DEMO_TODAY } from '../../src/data/demo';
import { seededDemo } from '../../src/state/AppContext';
import { defaultState } from '../../src/state/store';
import { makeProfile, makeState } from '../helpers';

const demo = seededDemo();
const r = buildRoadmap(demo, catalog, DEMO_TODAY)!;

describe('roadmap', () => {
  it('needs a profile and a target role', () => {
    expect(buildRoadmap(defaultState(), catalog, DEMO_TODAY)).toBeNull();
  });

  it('closes every skill gap, one level at a time, up to what the role needs', () => {
    const role = findRole(catalog, demo.targetRoleId)!;
    const learned = new Map<string, number>();
    for (const s of r.steps.filter((x) => x.kind === 'learn')) {
      const id = s.id.split('-')[1]!;
      const to = Number(s.id.split('-')[2]);
      expect(to).toBe((learned.get(id) ?? demo.profile!.skills[id] ?? 0) + 1); // never skips a level
      learned.set(id, to);
    }
    for (const { id, need } of role.skills)
      expect(Math.max(learned.get(id) ?? 0, demo.profile!.skills[id] ?? 0)).toBeGreaterThanOrEqual(need);
  });

  it('learns a prerequisite to Comfortable before the skill that builds on it', () => {
    const order = r.steps.map((s) => s.id);
    expect(order.indexOf('learn-js-2')).toBeLessThan(order.indexOf('learn-react-1'));
    expect(order.indexOf('learn-js-2')).toBeLessThan(order.indexOf('learn-ts-1'));
  });

  it('finishes the current project, then plans projects until there are enough to show', () => {
    const builds = r.steps.filter((s) => s.kind === 'build');
    const projects = new Set(builds.map((s) => s.id.split('-').slice(1, -1).join('-')));
    expect([...projects][0]).toBe(demo.activeProjectId);
    expect(projects.size + demo.finishedProjects.length).toBe(TARGET_PROJECTS);
    expect(builds[0]!.id).toBe(`build-${demo.activeProjectId}-${demo.nextMilestone}`); // starts where the student is
  });

  it('ends with applying to internships, and weeks never go backwards', () => {
    expect(r.steps.at(-1)!.kind).toBe('apply');
    for (let i = 1; i < r.steps.length; i++) expect(r.steps[i]!.week).toBeGreaterThanOrEqual(r.steps[i - 1]!.week);
    expect(r.weeks).toBe(r.steps.at(-1)!.week);
  });

  it('fits the hours: total work never exceeds the weekly hours available', () => {
    expect(r.totalHours).toBe(r.steps.reduce((n, s) => n + s.hours, 0));
    const available = (r.weeks - r.examWeeks) * r.hoursPerWeek + r.examWeeks * 1;
    expect(r.totalHours).toBeLessThanOrEqual(available);
    expect(r.totalHours).toBeGreaterThan(available - r.hoursPerWeek - 1);
  });

  it('more hours a week means ready sooner; fewer means later', () => {
    const fast = buildRoadmap(demo, catalog, DEMO_TODAY, 14)!;
    const slow = buildRoadmap(demo, catalog, DEMO_TODAY, 3)!;
    expect(fast.weeks).toBeLessThan(r.weeks);
    expect(slow.weeks).toBeGreaterThan(r.weeks);
    expect(fast.readyDate < r.readyDate).toBe(true);
  });

  it('counts an exam week as only 1 hour', () => {
    const withExam = buildRoadmap({ ...demo, examDates: [DEMO_TODAY] }, catalog, DEMO_TODAY)!;
    const without = buildRoadmap({ ...demo, examDates: [] }, catalog, DEMO_TODAY)!;
    expect(withExam.examWeeks).toBe(1);
    expect(without.examWeeks).toBe(0);
    expect(withExam.weeks).toBeGreaterThanOrEqual(without.weeks);
  });

  it('groups steps into phases by time', () => {
    expect(r.phases[0]!.id).toBe('now');
    expect(r.phases.flatMap((p) => p.steps)).toHaveLength(r.steps.length);
    for (const s of r.phases[0]!.steps) expect(s.week).toBeLessThanOrEqual(4);
  });

  it('a student who already meets the role only has the apply step left', () => {
    const role = findRole(catalog, 'frontend')!;
    const skills = Object.fromEntries(role.skills.map((s) => [s.id, s.need]));
    const done = makeState({ profile: makeProfile({ skills }), finishedProjects: ['notes-app', 'portfolio'], activeProjectId: null });
    const out = buildRoadmap(done, catalog, DEMO_TODAY)!;
    expect(out.steps.map((s) => s.kind)).toEqual(['apply']);
    expect(out.weeks).toBe(1);
  });
});
