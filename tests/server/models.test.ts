import { describe, expect, it } from 'vitest';
import { failureKind, rankFlashModels, thinkingFor } from '../../server/lib/gemini';

describe('failureKind', () => {
  it('logs only the status and Google status code, never free text from the error', () => {
    const err = Object.assign(
      new Error('{"error":{"code":429,"message":"quota for: secret student text","status":"RESOURCE_EXHAUSTED"}}'),
      { status: 429 },
    );
    expect(failureKind(err)).toBe('HTTP 429 RESOURCE_EXHAUSTED');
    expect(failureKind(Object.assign(new Error('plain text'), { status: 503 }))).toBe('HTTP 503');
    expect(failureKind(new Error('timeout'))).toBe('timeout');
    expect(failureKind(new TypeError('x'))).toBe('TypeError');
  });
});

describe('thinkingFor', () => {
  it('sends each model family the setting it supports', () => {
    expect(thinkingFor('gemini-3-flash-preview')).toHaveProperty('thinkingLevel');
    expect(thinkingFor('gemini-flash-latest')).toHaveProperty('thinkingLevel');
    expect(thinkingFor('gemini-2.5-flash')).toEqual({ thinkingBudget: 0 });
    expect(thinkingFor('gemini-2.0-flash')).toBeUndefined();
  });
});

describe('rankFlashModels', () => {
  it('tries the newest stable Flash-Lite first, then alternates with Flash, at most four', () => {
    const names = [
      'models/gemini-2.5-flash',
      'models/gemini-2.5-flash-lite',
      'models/gemini-3.8-flash',
      'models/gemini-3.5-flash',
      'models/gemini-3.5-flash-lite',
      'models/gemini-3.1-flash-lite',
      'models/gemini-3-flash-preview',
      'models/gemini-3.8-flash-tts',
      'models/gemini-2.5-pro',
    ];
    expect(rankFlashModels(names)).toEqual(['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.1-flash-lite', 'gemini-3.5-flash']);
  });

  it('uses previews only when no stable Flash model exists', () => {
    expect(rankFlashModels(['models/gemini-3-flash-preview', 'models/gemini-2.5-pro'])).toEqual(['gemini-3-flash-preview']);
  });

  it('returns an empty list when no Flash model is available', () => {
    expect(rankFlashModels(['models/gemini-2.5-pro'])).toEqual([]);
  });
});
