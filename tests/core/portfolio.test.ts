import { describe, expect, it } from 'vitest';
import { catalog } from '../../src/data';
import { demoState, DEMO_TODAY } from '../../src/data/demo';
import { buildPortfolio } from '../../src/core/portfolio';
import { setTaskDone } from '../../src/core/checkin';
import { demoWithWeek, makeState } from '../helpers';

describe('buildPortfolio', () => {
  it('is null without a profile', () => {
    expect(buildPortfolio(makeState({ profile: null }), catalog, DEMO_TODAY)).toBeNull();
  });

  it('separates quiz-verified skills from self-rated ones and skips unstarted skills', () => {
    const s = demoState();
    const state = { ...s, verified: { js: '2026-12-01' } };
    const p = buildPortfolio(state, catalog, DEMO_TODAY)!;
    expect(p.verified.map((v) => v.skillId)).toEqual(['js']);
    expect(p.verified[0]?.date).toBe('2026-12-01');
    expect(p.selfRated.some((x) => x.skillId === 'js')).toBe(false);
    const started = Object.entries(s.profile!.skills).filter(([id, l]) => l > 0 && id !== 'js').length;
    expect(p.selfRated).toHaveLength(started);
    expect(p.selfRated.every((x) => x.level > 0)).toBe(true);
  });

  it('lists only real project progress: finished projects and done milestones', () => {
    const s = { ...demoState(), finishedProjects: ['portfolio'], activeProjectId: 'notes-app', nextMilestone: 1 };
    const p = buildPortfolio(s, catalog, DEMO_TODAY)!;
    const finished = p.projects.find((x) => x.finished)!;
    expect(finished.title).toBe(catalog.projects.find((x) => x.id === 'portfolio')!.title);
    expect(finished.done).toBe(finished.total);
    const active = p.projects.find((x) => !x.finished)!;
    expect(active.done).toBe(1);
    expect(active.milestones).toHaveLength(1);
    // No progress, no entry.
    const none = buildPortfolio({ ...s, finishedProjects: [], nextMilestone: 0 }, catalog, DEMO_TODAY)!;
    expect(none.projects).toEqual([]);
  });

  it('counts only applications that were marked done', () => {
    const s = demoWithWeek();
    const before = buildPortfolio(s, catalog, DEMO_TODAY)!.applications.length;
    const after = buildPortfolio(setTaskDone(s, 'w3-apply-nptel-jan', true, DEMO_TODAY), catalog, DEMO_TODAY)!;
    expect(after.applications.length).toBe(before + 1);
    expect(after.applications.some((a) => a.id === 'nptel-jan')).toBe(true);
  });
});
