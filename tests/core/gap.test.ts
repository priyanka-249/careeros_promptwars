import { describe, expect, it } from 'vitest';
import { catalog } from '../../src/data';
import { demoState } from '../../src/data/demo';
import { skillGap } from '../../src/core/gap';
import { findRole } from '../../src/core/lookup';
import { makeProfile } from '../helpers';

const frontend = findRole(catalog, 'frontend')!;

describe('skillGap', () => {
  const gap = skillGap(demoState().profile!, frontend, catalog.skills);

  it('orders the demo student: ready first, bigger gap first, quick wins on ties', () => {
    expect(gap.map((g) => g.skillId)).toEqual(['js', 'git', 'html', 'css', 'react', 'ts', 'testing', 'api']);
    expect(gap.filter((g) => g.ready).map((g) => g.skillId)).toEqual(['js', 'git', 'html', 'css']);
    expect(gap[0]).toMatchObject({ current: 1, need: 3, gap: 2, hours: 20, ready: true });
  });

  it('never returns negative or zero gaps and skips skills already at need', () => {
    const profile = makeProfile({ skills: { html: 3, css: 3, git: 3 } });
    const items = skillGap(profile, frontend, catalog.skills);
    for (const g of items) expect(g.gap).toBeGreaterThan(0);
    expect(items.map((g) => g.skillId)).not.toContain('html');
    expect(items.map((g) => g.skillId)).not.toContain('git');
  });

  it('keeps prerequisites ahead of their dependants', () => {
    const items = skillGap(makeProfile(), frontend, catalog.skills);
    const pos = (id: string) => items.findIndex((g) => g.skillId === id);
    expect(pos('js')).toBeLessThan(pos('react'));
    expect(pos('js')).toBeLessThan(pos('ts'));
    expect(pos('html')).toBeLessThan(pos('css'));
    expect(items.find((g) => g.skillId === 'react')).toMatchObject({ ready: false, blockedBy: ['js'] });
  });

  it('returns nothing when the student already meets the role', () => {
    const skills = Object.fromEntries(frontend.skills.map((s) => [s.id, s.need]));
    expect(skillGap(makeProfile({ skills }), frontend, catalog.skills)).toEqual([]);
  });
});
