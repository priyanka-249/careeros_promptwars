import { describe, expect, it } from 'vitest';
import { catalog, questions } from '../../src/data';
import { demoState, DEMO_TODAY } from '../../src/data/demo';
import { biggestLift, readiness, READINESS_WEIGHTS } from '../../src/core/readiness';
import { makeState } from '../helpers';

describe('readiness', () => {
  it('weights sum to 1', () => {
    expect(Object.values(READINESS_WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });

  it('scores the demo student from transparent parts', () => {
    const r = readiness(demoState(), catalog, questions, DEMO_TODAY);
    const part = (id: string) => r.parts.find((p) => p.id === id)!;
    // html 2/3 + css 2/3 + js 1/3 + git 1/2 = 6 of 18 levels
    expect(part('skills')).toMatchObject({ value: 6 / 18, detail: '6 of 18 levels' });
    expect(part('verified').detail).toBe('2 of 7 skills proven');
    expect(part('projects').detail).toBe('1 of 4 milestones');
    expect(part('consistency').value).toBe(0.5);
    expect(part('opportunities').value).toBe(0.5);
    expect(r.score).toBeGreaterThan(0);
    expect(r.score).toBeLessThanOrEqual(100);
    const manual = r.parts.reduce((n, p) => n + p.weight * p.value, 0);
    expect(r.score).toBe(Math.round(manual * 100));
  });

  it('points at the part with the most to gain', () => {
    expect(biggestLift(readiness(demoState(), catalog, questions, DEMO_TODAY))?.id).toBe('skills');
  });

  it('is 0 without a profile', () => {
    expect(readiness(makeState({ profile: null }), catalog, questions, DEMO_TODAY)).toEqual({ score: 0, parts: [] });
  });
});
