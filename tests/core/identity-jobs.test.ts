import { describe, expect, it } from 'vitest';
import { buildIdentity, HEADLINE_MAX } from '../../src/core/identity';
import { PRACTICE_TARGET, selectionPlan } from '../../src/core/jobs';
import { buildPortfolio } from '../../src/core/portfolio';
import { catalog, questions } from '../../src/data';
import { DEMO_TODAY } from '../../src/data/demo';
import { seededDemo } from '../../src/state/AppContext';
import { makeProfile, makeState } from '../helpers';

const demo = seededDemo();
const portfolio = buildPortfolio(demo, catalog, DEMO_TODAY)!;

describe('professional identity', () => {
  const id = buildIdentity(portfolio, catalog);

  it('writes a short headline from the target role and proven skills', () => {
    expect(id.headline).toMatch(/^Aspiring Frontend Developer \| /);
    for (const s of portfolio.verified) expect(id.headline).toContain(s.name);
    expect(id.headline.length).toBeLessThanOrEqual(HEADLINE_MAX);
  });

  it('uses only recorded evidence: nothing the student has not done', () => {
    const fresh = buildIdentity(
      buildPortfolio(makeState({ profile: makeProfile({ skills: { html: 1 } }), activeProjectId: null }), catalog, DEMO_TODAY)!,
      catalog,
    );
    expect(fresh.bullets).toEqual([]);
    expect(fresh.about).not.toMatch(/Built|proven|streak/);
    expect(fresh.gaps.map((g) => g.to)).toEqual(['/home', '/practice', '/opportunities']);
  });

  it('turns project progress into resume bullets with the skills used', () => {
    const project = id.bullets.find((b) => b.includes('notes app'))!;
    expect(project).toMatch(/^Building a personal notes app/);
    expect(project).toContain('JavaScript');
    expect(project).toMatch(/\d of \d milestones done/);
  });

  it('says "finished" only for finished projects', () => {
    const state = { ...demo, finishedProjects: ['notes-app'], activeProjectId: 'portfolio', nextMilestone: 0 };
    const out = buildIdentity(buildPortfolio(state, catalog, DEMO_TODAY)!, catalog);
    expect(out.bullets[0]).toMatch(/^Built and shipped a personal notes app/);
    expect(out.about).toContain('Built a personal notes app');
  });

  it('falls back to a shorter headline when skills would make it too long', () => {
    const long = { ...portfolio, verified: Array.from({ length: 3 }, (_, i) => ({ ...portfolio.verified[0]!, name: 'X'.repeat(40) + i })) };
    expect(buildIdentity(long, catalog).headline).toBe('Aspiring Frontend Developer | 2nd-year CSE');
  });
});

describe('get selected', () => {
  const plan = selectionPlan(demo, catalog, questions, portfolio, DEMO_TODAY)!;

  it('builds a 6-point checklist, each with a link to where progress is made', () => {
    expect(plan.checklist).toHaveLength(6);
    expect(plan.doneCount).toBe(plan.checklist.filter((c) => c.done).length);
    for (const c of plan.checklist) expect(c.to).toMatch(/^\/[a-z]+$/);
  });

  it('marks items done only from evidence', () => {
    const byId = Object.fromEntries(plan.checklist.map((c) => [c.id, c]));
    expect(byId.applied!.done).toBe(portfolio.applications.length > 0);
    expect(byId.practice!.done).toBe(demo.dailyLog.length + demo.quizLog.length >= PRACTICE_TARGET);
    const empty = makeState({ activeProjectId: null });
    const none = selectionPlan(empty, catalog, questions, buildPortfolio(empty, catalog, DEMO_TODAY)!, DEMO_TODAY)!;
    expect(none.doneCount).toBe(0);
  });

  it('lists only internships, eligible or a stretch for this student', () => {
    expect(plan.internships.length).toBeGreaterThan(0);
    for (const r of plan.internships) expect(r.opp.type).toBe('internship');
  });

  it('outlines interview answers in STAR form from the student’s own project and history', () => {
    expect(plan.interview).toHaveLength(3);
    for (const a of plan.interview) for (const part of [a.situation, a.task, a.action, a.result]) expect(part.length).toBeGreaterThan(10);
    expect(plan.interview[0]!.situation).toContain('a personal notes app');
    expect(plan.interview[2]!.question).toBe('Why Frontend Developer?');
  });

  it('offers technical practice for every role skill that has a quiz', () => {
    expect(plan.practiceSkills.map((s) => s.id)).toContain('js');
    expect(plan.practiceSkills.find((s) => s.id === 'html')!.verified).toBe(!!demo.verified.html);
  });

  it('needs a profile and target role', () => {
    expect(selectionPlan(makeState({ targetRoleId: null }), catalog, questions, portfolio, DEMO_TODAY)).toBeNull();
  });
});
