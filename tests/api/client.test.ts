import { afterEach, describe, expect, it, vi } from 'vitest';
import { coach, explain } from '../../src/api/client';
import type { CoachRequest, ExplainRequest } from '../../src/core/explain';

const explainReq: ExplainRequest = {
  kind: 'task',
  profileSummary: 'Year 2 CSE',
  item: { id: 't1', title: 'Learn SQL' },
  reasons: ['Biggest gap'],
};
const coachReq: CoachRequest = { name: 'Asha', week: 3, completion: 0.8, streak: 2, changes: ['Lighter week'], upcoming: ['Learn SQL'] };
const respond = (body: unknown, ok = true) => vi.fn(async () => ({ ok, json: async () => body }) as Response);

afterEach(() => vi.unstubAllGlobals());

describe('api client', () => {
  it('returns the server text and marks it as AI', async () => {
    const fetchMock = respond({ text: 'Because SQL is your biggest gap.', source: 'ai' });
    vi.stubGlobal('fetch', fetchMock);
    await expect(explain(explainReq)).resolves.toEqual({ text: 'Because SQL is your biggest gap.', source: 'ai' });
    expect(fetchMock).toHaveBeenCalledWith('/api/explain', expect.objectContaining({ method: 'POST' }));
  });

  it('treats any unknown source as fallback and clips very long text', async () => {
    vi.stubGlobal('fetch', respond({ text: 'x'.repeat(5000), source: 'something-else' }));
    const out = await coach(coachReq);
    expect(out.source).toBe('fallback');
    expect(out.text).toHaveLength(1000);
  });

  it('falls back to rule-based text on an HTTP error', async () => {
    vi.stubGlobal('fetch', respond({}, false));
    const out = await explain(explainReq);
    expect(out.source).toBe('fallback');
    expect(out.text).toMatch(/Learn SQL|Biggest gap/);
  });

  it('falls back when the response has the wrong shape', async () => {
    vi.stubGlobal('fetch', respond({ message: 'nope' }));
    expect((await coach(coachReq)).source).toBe('fallback');
  });

  it('falls back when the network fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    );
    const out = await coach(coachReq);
    expect(out.source).toBe('fallback');
    expect(out.text.length).toBeGreaterThan(0);
  });
});
