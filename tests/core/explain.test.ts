import { describe, expect, it } from 'vitest';
import { catalog } from '../../src/data';
import { demoState } from '../../src/data/demo';
import { findRole } from '../../src/core/lookup';
import { explainCacheKey, explainRequest, fallbackCoach, fallbackExplain, profileSummary } from '../../src/core/explain';

describe('AI payloads and fallbacks', () => {
  const profile = demoState().profile!;

  it('summarises the profile without free text', () => {
    expect(profileSummary(profile, findRole(catalog, 'frontend'))).toBe(
      'Year 2 CSE student, 6 h/week, enjoys visual and people work, aiming for Frontend Developer',
    );
  });

  it('caps strings and arrays to the server limits', () => {
    const req = explainRequest('task', 'x'.repeat(500), { id: 'i'.repeat(200), title: 't'.repeat(300) }, Array(15).fill('r'.repeat(300)));
    expect(req.profileSummary).toHaveLength(200);
    expect(req.item.id).toHaveLength(80);
    expect(req.item.title).toHaveLength(200);
    expect(req.reasons).toHaveLength(10);
    expect(req.reasons[0]).toHaveLength(200);
    expect(explainCacheKey(req)).toContain('explain:task:');
  });

  it('builds deterministic fallbacks', () => {
    expect(fallbackExplain(['Closes in 6 days.', 'You are eligible'])).toBe('Closes in 6 days. You are eligible.');
    expect(fallbackExplain([])).toMatch(/follows from your profile/);
    const coach = fallbackCoach({ name: 'Ananya', week: 3, completion: 1, streak: 1, changes: ['Load stays at 7 h.'], upcoming: ['Learn JavaScript'] });
    expect(coach).toBe('Ananya, week 3 is set. Load stays at 7 h. Your streak is 1 week, so keep it going. Tip: start with "Learn JavaScript" early in the week, while you\'re fresh.');
    expect(fallbackCoach({ week: 1, completion: 0, streak: 0, changes: [], upcoming: [] })).toBe('week 1 is set. Your plan is ready.');
  });
});
