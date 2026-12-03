import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The SDK is replaced by a fake whose replies each test scripts, so nothing touches the network.
const calls: { model: string; thinking: unknown }[] = [];
let reply: (model: string, thinking: unknown) => string;

vi.mock('@google/genai', () => ({
  ThinkingLevel: { MINIMAL: 'MINIMAL' },
  GoogleGenAI: class {
    models = {
      generateContent: async (req: { model: string; config: { thinkingConfig?: unknown } }) => {
        calls.push({ model: req.model, thinking: req.config.thinkingConfig });
        return { text: reply(req.model, req.config.thinkingConfig) };
      },
    };
  },
}));

const { geminiGenerator } = await import('../../server/lib/gemini');

const httpError = (status: number) => Object.assign(new Error(`HTTP ${status}`), { status });
const signal = () => new AbortController().signal;
const listed = (...names: string[]) =>
  vi.fn(
    async () =>
      new Response(
        JSON.stringify({ models: names.map((n) => ({ name: `models/${n}`, supportedGenerationMethods: ['generateContent'] })) }),
      ),
  );

beforeEach(() => {
  calls.length = 0;
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('geminiGenerator', () => {
  it('returns null without a key, so the app uses rule-based text', () => {
    expect(geminiGenerator({})).toBeNull();
    expect(geminiGenerator({ GEMINI_API_KEY: '   ' })).toBeNull();
  });

  it('uses GEMINI_MODEL directly when it is set', async () => {
    reply = () => 'hello';
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const gen = geminiGenerator({ GEMINI_API_KEY: 'k', GEMINI_MODEL: 'gemini-3.5-flash' })!;
    expect(await gen('sys', 'p', signal())).toBe('hello');
    expect(calls.map((c) => c.model)).toEqual(['gemini-3.5-flash']);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('without GEMINI_MODEL, starts with the newest Flash-Lite model this key can use', async () => {
    reply = () => 'ok';
    vi.stubGlobal('fetch', listed('gemini-2.5-pro', 'gemini-3.5-flash', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'));
    const gen = geminiGenerator({ GEMINI_API_KEY: 'k' })!;
    expect(await gen('sys', 'p', signal())).toBe('ok');
    expect(calls[0]!.model).toBe('gemini-3.5-flash-lite');
  });

  it('moves to the next model on 404, quota (429) and overload (503), then remembers the one that works', async () => {
    reply = (model) => {
      if (model === 'gemini-3.5-flash-lite') throw httpError(503);
      if (model === 'gemini-3.8-flash') throw httpError(429);
      return `from ${model}`;
    };
    const fetchSpy = listed('gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.5-flash');
    vi.stubGlobal('fetch', fetchSpy);
    const gen = geminiGenerator({ GEMINI_API_KEY: 'k' })!;
    expect(await gen('sys', 'p', signal())).toBe('from gemini-3.5-flash');
    expect(calls.map((c) => c.model)).toEqual(['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.5-flash']);
    calls.length = 0;
    expect(await gen('sys', 'p', signal())).toBe('from gemini-3.5-flash');
    expect(calls.map((c) => c.model)).toEqual(['gemini-3.5-flash']);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('moves on when a model is too slow, and gives up only when the whole request times out', async () => {
    // A model in `slow` never answers; the others answer at once.
    const slow = new Set(['gemini-3.5-flash-lite']);
    reply = (model) => (slow.has(model) ? (new Promise<string>(() => {}) as unknown as string) : `from ${model}`);
    vi.stubGlobal('fetch', listed('gemini-3.5-flash-lite', 'gemini-3.8-flash'));
    const gen = geminiGenerator({ GEMINI_API_KEY: 'k' }, 20)!;
    expect(await gen('s', 'p', signal())).toBe('from gemini-3.8-flash');
    expect(calls.map((c) => c.model)).toEqual(['gemini-3.5-flash-lite', 'gemini-3.8-flash']);

    // The caller's own timeout still wins: an aborted request is not retried on another model.
    calls.length = 0;
    slow.add('gemini-3.8-flash');
    const outer = new AbortController();
    const pending = gen('s', 'p', outer.signal);
    outer.abort();
    await expect(pending).rejects.toThrow('timeout');
    expect(calls).toHaveLength(1);
  });

  it('does not retry other errors (for example a bad key) and gives up when models run out', async () => {
    reply = () => {
      throw httpError(403);
    };
    vi.stubGlobal('fetch', listed('gemini-3.8-flash'));
    await expect(geminiGenerator({ GEMINI_API_KEY: 'k', GEMINI_MODEL: 'gemini-3.8-flash' })!('s', 'p', signal())).rejects.toMatchObject({
      status: 403,
    });

    reply = () => {
      throw httpError(429);
    };
    calls.length = 0;
    await expect(geminiGenerator({ GEMINI_API_KEY: 'k' })!('s', 'p', signal())).rejects.toMatchObject({ status: 429 });
    expect(calls.map((c) => c.model)).toEqual(['gemini-3.8-flash']);
  });

  it('retries once without the thinking setting when a model rejects it (400)', async () => {
    reply = (_m, thinking) => {
      if (thinking) throw httpError(400);
      return 'no thinking';
    };
    const gen = geminiGenerator({ GEMINI_API_KEY: 'k', GEMINI_MODEL: 'gemini-3.8-flash' })!;
    expect(await gen('s', 'p', signal())).toBe('no thinking');
    expect(calls.map((c) => c.thinking)).toEqual([{ thinkingLevel: 'MINIMAL' }, undefined]);
  });

  it('fails cleanly when the model list cannot be fetched', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('nope', { status: 403 })),
    );
    await expect(geminiGenerator({ GEMINI_API_KEY: 'k' })!('s', 'p', signal())).rejects.toThrow(/No Gemini Flash model/);
  });

  it('sends the key only in a header, never in the URL', async () => {
    reply = () => 'ok';
    const fetchSpy = listed('gemini-3.8-flash');
    vi.stubGlobal('fetch', fetchSpy);
    await geminiGenerator({ GEMINI_API_KEY: 'secret-key' })!('s', 'p', signal());
    const [url, init] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).not.toContain('secret-key');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('secret-key');
  });
});
