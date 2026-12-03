import { describe, expect, it } from 'vitest';
import { AI_CACHE_MAX, defaultState, loadState, parseState, saveState, trimAiCache, type KV } from '../../src/state/store';
import { demoState } from '../../src/data/demo';

function memory(initial: Record<string, string> = {}): KV & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => {
      data[k] = v;
    },
    removeItem: (k) => {
      delete data[k];
    },
  };
}

const throwing: KV = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('quota');
  },
  removeItem: () => {
    throw new Error('blocked');
  },
};

describe('store', () => {
  it('round-trips a valid state', () => {
    const kv = memory();
    const s = demoState();
    expect(saveState(kv, s)).toBe(true);
    expect(loadState(kv)).toEqual(s);
  });

  it('falls back to the default for missing, corrupt or wrong-version data', () => {
    expect(loadState(memory())).toEqual(defaultState());
    expect(loadState(memory({ 'careeros:v1': '{not json' }))).toEqual(defaultState());
    expect(parseState(JSON.stringify({ ...demoState(), version: 0 }))).toEqual(defaultState());
    expect(parseState(JSON.stringify({ ...demoState(), version: 2 }))).toEqual(defaultState());
    expect(parseState('null')).toEqual(defaultState());
    expect(parseState('[]')).toEqual(defaultState());
  });

  it('rejects structurally broken data', () => {
    const broken = { ...demoState(), weeks: [{ index: 1, tasks: 'nope' }] };
    expect(parseState(JSON.stringify(broken))).toEqual(defaultState());
    const badProfile = { ...demoState(), profile: { name: 3 } };
    expect(parseState(JSON.stringify(badProfile))).toEqual(defaultState());
  });

  it('survives storage that throws', () => {
    expect(loadState(throwing)).toEqual(defaultState());
    expect(saveState(throwing, demoState())).toBe(false);
    expect(loadState(null)).toEqual(defaultState());
  });

  it('keeps an older v1 save that predates quizzes, adding empty quiz fields', () => {
    const { verified: _v, quizLog: _q, dailyLog: _d, ...old } = demoState();
    void _v;
    void _q;
    void _d;
    const s = parseState(JSON.stringify(old));
    expect(s.weeks).toHaveLength(2);
    expect(s).toMatchObject({ verified: {}, quizLog: [], dailyLog: [] });
  });

  it('repairs missing optional fields', () => {
    const { aiCache: _a, settings: _s, ...rest } = demoState();
    void _a;
    void _s;
    const s = parseState(JSON.stringify(rest));
    expect(s.aiCache).toEqual({});
    expect(s.settings).toEqual({ motion: 'system', textSize: 'normal' });
  });

  it('keeps the exam-week flag and rejects a malformed one', () => {
    const state = demoState();
    const weeks = state.weeks.map((w, i) => (i === 0 ? { ...w, exam: true } : w));
    expect(parseState(JSON.stringify({ ...state, weeks })).weeks[0]?.exam).toBe(true);
    const bad = state.weeks.map((w, i) => (i === 0 ? { ...w, exam: 'yes' } : w));
    expect(parseState(JSON.stringify({ ...state, weeks: bad }))).toEqual(defaultState());
  });

  it('repairs exam dates: missing becomes empty, bad entries are dropped', () => {
    const { examDates: _e, ...old } = demoState();
    void _e;
    expect(parseState(JSON.stringify(old)).examDates).toEqual([]);
    const messy = { ...demoState(), examDates: ['2026-12-21', 'soon', 42] };
    expect(parseState(JSON.stringify(messy)).examDates).toEqual(['2026-12-21']);
  });
});

describe('AI text cache', () => {
  it('keeps only string entries and at most AI_CACHE_MAX, newest kept', () => {
    const big: Record<string, unknown> = { bad: 42, worse: { html: '<b>' } };
    for (let i = 0; i < AI_CACHE_MAX + 20; i++) big[`k${i}`] = `text ${i}`;
    const out = trimAiCache(big);
    expect(Object.keys(out)).toHaveLength(AI_CACHE_MAX);
    expect(out.bad).toBeUndefined();
    expect(out[`k${AI_CACHE_MAX + 19}`]).toBe(`text ${AI_CACHE_MAX + 19}`);
    expect(out.k0).toBeUndefined();
  });

  it('repairs a tampered cache when loading saved data', () => {
    const s = parseState(JSON.stringify({ ...demoState(), aiCache: { a: 'ok', b: 7 } }));
    expect(s.aiCache).toEqual({ a: 'ok' });
  });
});
