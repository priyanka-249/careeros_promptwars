import { describe, expect, it } from 'vitest';
import { catalog, questions, quiz } from '../../src/data';
import { BRANCHES, INTERESTS } from '../../src/core/types';
import { isISODate } from '../../src/core/date';

const skillIds = new Set(catalog.skills.map((s) => s.id));

describe('seed data', () => {
  it('has the expected counts', () => {
    expect(catalog.skills).toHaveLength(30);
    expect(catalog.roles).toHaveLength(11);
    expect(catalog.projects).toHaveLength(12);
    expect(catalog.opportunities).toHaveLength(15);
    expect(quiz.questions).toHaveLength(8);
  });

  it('has unique ids', () => {
    for (const list of [catalog.skills, catalog.roles, catalog.projects, catalog.opportunities]) {
      const ids = list.map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('references only skills that exist', () => {
    const refs = [
      ...catalog.skills.flatMap((s) => s.prereqs),
      ...catalog.roles.flatMap((r) => r.skills.map((s) => s.id)),
      ...catalog.projects.flatMap((p) => p.skills),
      ...catalog.opportunities.flatMap((o) => o.eligibility.skills),
      ...quiz.ratedSkills,
    ];
    for (const id of refs) expect(skillIds, `unknown skill ${id}`).toContain(id);
  });

  it('has no prerequisite cycles', () => {
    const prereqs = new Map(catalog.skills.map((s) => [s.id, s.prereqs]));
    const state = new Map<string, 'visiting' | 'done'>();
    const visit = (id: string, path: string[]): void => {
      if (state.get(id) === 'done') return;
      if (state.get(id) === 'visiting') throw new Error(`cycle: ${[...path, id].join(' → ')}`);
      state.set(id, 'visiting');
      for (const p of prereqs.get(id) ?? []) visit(p, [...path, id]);
      state.set(id, 'done');
    };
    expect(() => catalog.skills.forEach((s) => visit(s.id, []))).not.toThrow();
  });

  it('gives every role at least 4 skills and a full interest vector', () => {
    for (const r of catalog.roles) {
      expect(r.skills.length).toBeGreaterThanOrEqual(4);
      for (const k of INTERESTS) expect(r.interests[k]).toBeGreaterThanOrEqual(0);
      for (const b of Object.keys(r.branchFit)) expect(BRANCHES).toContain(b);
    }
  });

  it('uses https:// for every URL', () => {
    const urls = [...catalog.skills.flatMap((s) => s.resources.map((r) => r.url)), ...catalog.opportunities.map((o) => o.url)];
    for (const u of urls) expect(u.startsWith('https://'), u).toBe(true);
  });

  it('marks every opportunity illustrative with a valid schedule', () => {
    for (const o of catalog.opportunities) {
      expect(o.illustrative).toBe(true);
      if (o.deadline) expect(isISODate(o.deadline)).toBe(true);
      if (o.recurring === 'weekly') expect(o.weekday).toBeGreaterThanOrEqual(0);
    }
  });

  it('has well-formed quiz questions: 4 distinct options, enough per skill', () => {
    const ids = questions.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    const perSkill = new Map<string, number>();
    for (const q of questions) {
      expect(skillIds, `unknown skill ${q.skill}`).toContain(q.skill);
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size, q.id).toBe(4);
      expect(q.why.length).toBeGreaterThan(10);
      perSkill.set(q.skill, (perSkill.get(q.skill) ?? 0) + 1);
    }
    for (const [skill, n] of perSkill) expect(n, skill).toBeGreaterThanOrEqual(5);
  });

  it('lets each quiz interest reach exactly 3 points', () => {
    for (const k of INTERESTS) {
      const max = quiz.questions.filter((q) => q.a.adds.includes(k) || q.b.adds.includes(k)).length;
      expect(max, k).toBe(3);
    }
  });
});
