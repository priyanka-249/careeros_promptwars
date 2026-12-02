import { describe, expect, it } from 'vitest';
import { catalog } from '../../src/data';
import { demoState, DEMO_TODAY } from '../../src/data/demo';
import { daysLeftLabel, rankOpportunities } from '../../src/core/opportunities';
import type { Opportunity } from '../../src/core/types';
import { makeProfile } from '../helpers';

function opp(over: Partial<Opportunity> & { id: string }): Opportunity {
  return {
    title: over.id,
    org: 'Org',
    type: 'hackathon',
    url: 'https://example.com',
    deadline: '2026-12-20',
    eligibility: { years: [1, 2, 3, 4], branches: 'any', skills: [] },
    illustrative: true,
    ...over,
  };
}

describe('rankOpportunities', () => {
  const today = DEMO_TODAY;

  it('returns [] for an empty list', () => {
    expect(rankOpportunities(makeProfile(), [], today)).toEqual([]);
  });

  it('excludes past deadlines and wrong year or branch', () => {
    const list = [
      opp({ id: 'past', deadline: '2026-12-01' }),
      opp({ id: 'year', eligibility: { years: [3, 4], branches: 'any', skills: [] } }),
      opp({ id: 'branch', eligibility: { years: [2], branches: ['ECE'], skills: [] } }),
      opp({ id: 'ok', eligibility: { years: [2], branches: ['CSE'], skills: [] } }),
    ];
    expect(rankOpportunities(makeProfile(), list, today).map((r) => r.opp.id)).toEqual(['ok']);
  });

  it('marks one missing skill as stretch and drops two missing', () => {
    const list = [
      opp({ id: 'one', eligibility: { years: [2], branches: 'any', skills: ['python'] } }),
      opp({ id: 'two', eligibility: { years: [2], branches: 'any', skills: ['python', 'sql'] } }),
      opp({ id: 'has', eligibility: { years: [2], branches: 'any', skills: ['git'] } }),
    ];
    const ranked = rankOpportunities(makeProfile({ skills: { git: 1 } }), list, today);
    expect(ranked.map((r) => [r.opp.id, r.status])).toEqual([
      ['has', 'eligible'],
      ['one', 'stretch'],
    ]);
    expect(ranked[1]?.missing).toEqual(['python']);
  });

  it('sorts eligible before stretch, then by days left, rolling last', () => {
    const list = [
      opp({ id: 'rolling', deadline: null }),
      opp({ id: 'late', deadline: '2026-12-30' }),
      opp({ id: 'soon', deadline: '2026-12-06' }),
      opp({ id: 'stretch-soon', deadline: '2026-12-05', eligibility: { years: [2], branches: 'any', skills: ['sql'] } }),
    ];
    const ranked = rankOpportunities(makeProfile(), list, today);
    expect(ranked.map((r) => r.opp.id)).toEqual(['soon', 'late', 'rolling', 'stretch-soon']);
    expect(ranked[2]?.daysLeft).toBe(Infinity);
    expect(daysLeftLabel(ranked[2]!)).toBe('Open anytime');
    expect(ranked[2]?.urgency).toBeNull();
  });

  it('only lets one-off deadlines be urgent', () => {
    const ranked = rankOpportunities(demoState().profile!, catalog.opportunities, today);
    const by = (id: string) => ranked.find((r) => r.opp.id === id)!;
    expect(by('nptel-jan')).toMatchObject({ daysLeft: 6, urgency: 'closing-soon', oneOff: true });
    expect(by('codechef-starters')).toMatchObject({ daysLeft: 5, dueDate: '2026-12-09', urgency: null, oneOff: false });
    expect(by('leetcode-weekly')).toMatchObject({ daysLeft: 2, urgency: null });
    expect(by('kaggle-playground')).toMatchObject({ status: 'stretch', missing: ['pandas'], urgency: null });
    expect(by('gdg-event').urgency).toBe('this-month');
    expect(by('skills-boost')).toMatchObject({ dueDate: '2026-12-31', daysLeft: 27 });
  });
});
