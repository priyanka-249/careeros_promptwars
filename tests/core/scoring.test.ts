import { describe, expect, it } from 'vitest';
import { catalog } from '../../src/data';
import { demoState } from '../../src/data/demo';
import { cosine, factorBreakdown, rankAllRoles, scoreRoles, type RankedRole } from '../../src/core/scoring';
import type { Role } from '../../src/core/types';
import { makeProfile } from '../helpers';

const roles = catalog.roles;

describe('scoreRoles', () => {
  it('ranks Frontend Developer first for the demo student', () => {
    const profile = demoState().profile!;
    const top = scoreRoles(profile, roles);
    expect(top).toHaveLength(3);
    expect(top[0]?.role.id).toBe('frontend');
  });

  it('puts an interest-heavy profile on the matching role', () => {
    const profile = makeProfile({
      branch: 'ECE',
      interests: { visual: 0, systems: 0.3, data: 0, hardware: 1, security: 0, people: 0 },
      values: ['stability', 'impact'],
    });
    expect(scoreRoles(profile, roles)[0]?.role.id).toBe('embedded-iot');

    const security = makeProfile({ interests: { visual: 0, systems: 0.3, data: 0, hardware: 0, security: 1, people: 0 } });
    expect(scoreRoles(security, roles)[0]?.role.id).toBe('cyber');
  });

  it('lets branch fit break a near-tie', () => {
    const base: Omit<Role, 'id' | 'title' | 'branchFit'> = {
      blurb: '',
      interests: { visual: 1, systems: 0, data: 0, hardware: 0, security: 0, people: 0 },
      values: ['impact'],
      skills: [{ id: 'html', need: 2 }],
    };
    const a: Role = { ...base, id: 'a', title: 'A Developer', branchFit: { ECE: 0.5 } };
    const b: Role = { ...base, id: 'b', title: 'B Developer', branchFit: { ECE: 0.9 } };
    const profile = makeProfile({ branch: 'ECE', interests: { visual: 1, systems: 0, data: 0, hardware: 0, security: 0, people: 0 } });
    expect(rankAllRoles(profile, [a, b])[0]?.role.id).toBe('b');
  });

  it('breaks exact ties by head start', () => {
    const base: Omit<Role, 'id' | 'title' | 'skills' | 'branchFit'> = {
      blurb: '',
      interests: { visual: 1, systems: 0, data: 0, hardware: 0, security: 0, people: 0 },
      values: [],
    };
    // 0.2·headStart + 0.2·branchFit is 0.3 for both, so the totals tie exactly.
    const slow: Role = {
      ...base,
      id: 'slow',
      title: 'Slow',
      branchFit: { CSE: 1 },
      skills: [
        { id: 'html', need: 2 },
        { id: 'react', need: 2 },
      ],
    };
    const quick: Role = { ...base, id: 'quick', title: 'Quick', branchFit: { CSE: 0.5 }, skills: [{ id: 'html', need: 2 }] };
    const profile = makeProfile({
      skills: { html: 2 },
      interests: { visual: 1, systems: 0, data: 0, hardware: 0, security: 0, people: 0 },
    });
    const ranked = rankAllRoles(profile, [slow, quick]);
    expect(ranked[0]?.score).toBe(ranked[1]?.score);
    expect(ranked.map((r) => r.role.id)).toEqual(['quick', 'slow']);
  });

  it('returns scores within 0–100 with two non-empty reasons', () => {
    const profile = demoState().profile!;
    for (const r of rankAllRoles(profile, roles)) {
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(100);
      expect(r.reasons).toHaveLength(2);
      for (const reason of r.reasons) expect(reason.length).toBeGreaterThan(5);
    }
  });

  it('does not crash on an all-zero interest profile', () => {
    const top = scoreRoles(makeProfile(), roles);
    expect(top).toHaveLength(3);
    for (const r of top) expect(Number.isFinite(r.score)).toBe(true);
    expect(cosine(makeProfile().interests, roles[0]!.interests)).toBe(0);
  });
});

describe('factorBreakdown', () => {
  it('splits each top role score into its four weighted factors', () => {
    const top = scoreRoles(demoState().profile!, roles);
    const rows = factorBreakdown(top);
    expect(rows.map((r) => r.key)).toEqual(['interestFit', 'headStart', 'branchFit', 'valuesFit']);
    expect(rows.reduce((n, r) => n + r.weight, 0)).toBeCloseTo(1);
    top.forEach((r, i) => {
      const total = rows.reduce((n, row) => n + row.points[i]!, 0);
      // Each factor is rounded on its own, so the parts can be off by a point or two.
      expect(Math.abs(total - r.score)).toBeLessThanOrEqual(2);
    });
    for (const row of rows) for (const p of row.points) expect(p).toBeLessThanOrEqual(Math.round(row.weight * 100));
  });

  it('marks the strongest role on each factor, and none on a tie', () => {
    const role = roles[0]!;
    const make = (interestFit: number): RankedRole => ({
      role,
      score: 0,
      reasons: [],
      factors: { interestFit, headStart: 0.5, branchFit: 0.5, valuesFit: 0.5 },
    });
    const rows = factorBreakdown([make(0.2), make(0.9), make(0.4)]);
    expect(rows[0]?.best).toBe(1);
    expect(rows[1]?.best).toBeNull();
  });
});
