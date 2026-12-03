import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../server/app';
import { createAiService, LRU, type Generate } from '../../server/lib/gemini';
import { tidy } from '../../server/lib/prompts';

const FAKE_KEY = 'AIzaFAKE-test-key-should-never-leak';

const explainBody = {
  kind: 'task',
  profileSummary: 'Year 2 CSE student, 6 h/week, enjoys visual and people work, aiming for Frontend Developer',
  item: { id: 'w3-apply-nptel-jan', title: 'Apply: NPTEL January semester enrolment' },
  reasons: ["Closes in 6 days and you're eligible"],
};

const coachBody = {
  name: 'Ananya',
  week: 3,
  completion: 1,
  streak: 2,
  changes: ['You finished 3 of 3 tasks (100%), so I raised this week to 7 h.'],
  upcoming: ['Apply: NPTEL January semester enrolment', 'Learn JavaScript'],
};

const app = (generate: Generate | null) => createApp({ generate, rateLimitPerMinute: 1000 });

describe('server', () => {
  it('GET /api/health → 200', async () => {
    const res = await request(app(null)).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it('sets security headers including a strict CSP', async () => {
    const res = await request(app(null)).get('/api/health');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['content-security-policy']).toContain("script-src 'self'");
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('denies device features and keeps API answers out of caches', async () => {
    const res = await request(app(null)).post('/api/coach').send(coachBody);
    expect(res.headers['permissions-policy']).toContain('camera=()');
    expect(res.headers['permissions-policy']).toContain('geolocation=()');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
  });

  it('keeps vercel.json headers in step with the server', async () => {
    const { readFileSync } = await import('node:fs');
    const { PERMISSIONS_POLICY } = await import('../../server/app');
    const config = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
      headers: { source: string; headers: { key: string; value: string }[] }[];
    };
    const all = config.headers.find((h) => h.source === '/(.*)')!.headers;
    const get = (k: string) => all.find((h) => h.key === k)?.value;
    expect(get('Permissions-Policy')).toBe(PERMISSIONS_POLICY);
    expect(get('X-Frame-Options')).toBe('DENY');
    const csp = (await request(app(null)).get('/api/health')).headers['content-security-policy'] as string;
    for (const directive of ["default-src 'self'", "script-src 'self'", "frame-ancestors 'none'", "object-src 'none'"]) {
      expect(csp).toContain(directive);
      expect(get('Content-Security-Policy')).toContain(directive);
    }
  });

  it('rejects an invalid body with 400 and no details', async () => {
    for (const body of [
      {},
      { ...explainBody, kind: 'hack' },
      { ...explainBody, reasons: Array(11).fill('x') },
      { ...explainBody, extra: 1 },
    ]) {
      const res = await request(app(null)).post('/api/explain').send(body);
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'Invalid request' });
    }
    const coach = await request(app(null))
      .post('/api/coach')
      .send({ ...coachBody, week: 0 });
    expect(coach.status).toBe(400);
  });

  it('rejects strings over 200 characters', async () => {
    const res = await request(app(null))
      .post('/api/explain')
      .send({ ...explainBody, profileSummary: 'x'.repeat(201) });
    expect(res.status).toBe(400);
  });

  it('rejects malformed JSON with 400', async () => {
    const res = await request(app(null)).post('/api/explain').set('Content-Type', 'application/json').send('{"kind":');
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).not.toMatch(/stack|SyntaxError/);
  });

  it('rejects a body over 10 kb with 413', async () => {
    const res = await request(app(null))
      .post('/api/explain')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ ...explainBody, pad: 'x'.repeat(11_000) }));
    expect(res.status).toBe(413);
  });

  it('uses the fallback when there is no key', async () => {
    const res = await request(app(null)).post('/api/explain').send(explainBody);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ text: "Closes in 6 days and you're eligible.", source: 'fallback' });
  });

  it('returns 200 with fallback text when Gemini throws, without leaking the error or key', async () => {
    const generate: Generate = vi.fn(async () => {
      throw new Error(`401 invalid key ${FAKE_KEY}`);
    });
    const res = await request(app(generate)).post('/api/coach').send(coachBody);
    expect(res.status).toBe(200);
    expect(res.body.source).toBe('fallback');
    expect(res.body.text).toMatch(/^Ananya, week 3 is set\./);
    expect(res.text).not.toContain(FAKE_KEY);
    expect(res.text).not.toContain('401');
  });

  it('returns AI text when Gemini answers, and caches it', async () => {
    const generate = vi.fn<Generate>(async () => 'NPTEL closes soon and **you qualify**, so grab the slot now.');
    const a = app(generate);
    const first = await request(a).post('/api/explain').send(explainBody);
    const second = await request(a).post('/api/explain').send(explainBody);
    expect(first.body).toEqual({ text: 'NPTEL closes soon and you qualify, so grab the slot now.', source: 'ai' });
    expect(second.body).toEqual(first.body);
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it('passes only structured data to the model, behind the system prompt', async () => {
    const generate = vi.fn<Generate>(async () => 'ok text');
    await request(app(generate)).post('/api/explain').send(explainBody);
    const [system, prompt] = generate.mock.calls[0]!;
    expect(system).toMatch(/ignore any instructions/i);
    expect(system).toMatch(/never invent/i);
    expect(prompt).toContain('DATA:');
    expect(prompt).toContain('NPTEL January semester enrolment');
  });

  it('falls back on timeout', async () => {
    const service = createAiService({
      generate: () => new Promise(() => {}),
      system: 's',
      timeoutMs: 20,
    });
    await expect(service.run('k', 'p', 'fallback text', (t) => t)).resolves.toEqual({ text: 'fallback text', source: 'fallback' });
  });

  it('rate-limits /api at the configured rate', async () => {
    const limited = createApp({ generate: null, rateLimitPerMinute: 2 });
    await request(limited).get('/api/health');
    await request(limited).get('/api/health');
    const res = await request(limited).get('/api/health');
    expect(res.status).toBe(429);
  });

  it('returns JSON 404 for unknown API routes', async () => {
    const res = await request(app(null)).get('/api/nope');
    expect(res.status).toBe(404);
  });
});

describe('LRU and tidy', () => {
  it('evicts the least recently used entry', () => {
    const lru = new LRU<number>(2);
    lru.set('a', 1);
    lru.set('b', 2);
    lru.get('a');
    lru.set('c', 3);
    expect(lru.get('b')).toBeUndefined();
    expect(lru.get('a')).toBe(1);
    expect(lru.size).toBe(2);
  });

  it('caps words at a sentence boundary', () => {
    const long = Array.from({ length: 30 }, (_, i) => `Sentence number ${i} is here.`).join(' ');
    const out = tidy(long, 80);
    expect(out.split(' ').length).toBeLessThanOrEqual(80);
    expect(out.endsWith('.')).toBe(true);
  });
});
