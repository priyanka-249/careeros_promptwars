import { GoogleGenAI } from '@google/genai';
import { LRU } from './cache.js';
import { createLogger } from './logger.js';
import { failureKind, listModels, rankFlashModels, RETRY_ON, SLOW, statusOf, thinkingFor } from './models.js';

// Re-exported so callers and tests keep a single import point for the AI layer.
export { hashKey, LRU } from './cache.js';
export { failureKind, rankFlashModels, thinkingFor } from './models.js';

const log = createLogger('ai');

/** Generates text for a prompt. Injected so tests never touch the network. */
export type Generate = (systemInstruction: string, prompt: string, signal: AbortSignal) => Promise<string>;

export const TIMEOUT_MS = 8_000;
const MAX_OUTPUT_TOKENS = 200;
const CACHE_SIZE = 200;

/** Per-model time limit: well inside TIMEOUT_MS, so a slow model leaves time to try the next one. */
export const ATTEMPT_MS = 3_500;

/** The real Gemini client, or null when no key is configured. The key never leaves this module. */
export function geminiGenerator(env: NodeJS.ProcessEnv = process.env, attemptMs = ATTEMPT_MS): Generate | null {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  const ai = new GoogleGenAI({ apiKey });
  // With no GEMINI_MODEL, the first call picks one from the models this key can use.
  let model = env.GEMINI_MODEL?.trim() || '';
  // Set when the model rejects our thinking setting; from then on we send none.
  let useThinking = true;

  const send = async (name: string, systemInstruction: string, prompt: string, signal: AbortSignal) => {
    const res = await ai.models.generateContent({
      model: name,
      contents: prompt,
      config: {
        systemInstruction,
        maxOutputTokens: MAX_OUTPUT_TOKENS,
        temperature: 0.6,
        thinkingConfig: useThinking ? thinkingFor(name) : undefined,
        abortSignal: signal,
      },
    });
    return res.text ?? '';
  };

  // A 400 usually means this model doesn't accept our thinking setting: retry once without it.
  const call = async (name: string, systemInstruction: string, prompt: string, signal: AbortSignal) => {
    try {
      return await send(name, systemInstruction, prompt, signal);
    } catch (err) {
      if (!useThinking || statusOf(err) !== 400 || !thinkingFor(name)) throw err;
      useThinking = false;
      log.warn(`${name} rejected the thinking setting (${failureKind(err)}); retrying without it.`);
      return send(name, systemInstruction, prompt, signal);
    }
  };

  // Models to try when one is missing (404), out of quota (429) or overloaded (5xx).
  // Filled once, from the models this key can actually use.
  let fallbacks: string[] | null = null;
  const nextModel = async (signal: AbortSignal) => {
    if (!fallbacks) fallbacks = rankFlashModels(await listModels(apiKey, signal)).filter((m) => m !== model);
    return fallbacks.shift();
  };

  // One model gets at most attemptMs; a model that is slow (overloaded) is treated like one that
  // failed, so the request can still be answered by the next model within the overall timeout.
  const attempt = async (name: string, systemInstruction: string, prompt: string, signal: AbortSignal) => {
    const own = new AbortController();
    const stop = () => own.abort();
    signal.addEventListener('abort', stop, { once: true });
    const timer = setTimeout(stop, attemptMs);
    try {
      return await Promise.race([
        call(name, systemInstruction, prompt, own.signal),
        new Promise<never>((_, reject) =>
          own.signal.addEventListener(
            'abort',
            () => reject(signal.aborted ? new Error('timeout') : Object.assign(new Error('slow model'), { status: SLOW })),
            { once: true },
          ),
        ),
      ]);
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', stop);
    }
  };

  return async (systemInstruction, prompt, signal) => {
    if (!model) {
      const first = await nextModel(signal);
      if (!first) throw new Error('No Gemini Flash model is available for this key');
      model = first;
    }
    for (;;) {
      try {
        return await attempt(model, systemInstruction, prompt, signal);
      } catch (err) {
        const status = statusOf(err);
        if (signal.aborted || !RETRY_ON.has(status as number)) throw err;
        const next = await nextModel(signal);
        if (!next) throw err;
        const why = status === SLOW ? `took over ${attemptMs / 1000} s` : `failed with HTTP ${status}`;
        log.warn(`Model "${model}" ${why}; trying "${next}". Set GEMINI_MODEL=${next} to skip this.`);
        model = next;
        useThinking = true;
      }
    }
  };
}

/** Text for the client, and whether Gemini wrote it or the rule-based fallback did. */
export interface AiResult {
  text: string;
  source: 'ai' | 'fallback';
}

/** Runs a prompt with caching, a timeout and a guaranteed fallback. */
export interface AiService {
  run(cacheKey: string, prompt: string, fallback: string, tidy: (t: string) => string): Promise<AiResult>;
}

/**
 * Wraps a Generate function with an LRU cache and an overall timeout. Any failure, empty answer or
 * missing key yields the supplied fallback, so the API never errors because of the model.
 */
export function createAiService(opts: { generate: Generate | null; system: string; timeoutMs?: number; cacheSize?: number }): AiService {
  const cache = new LRU<string>(opts.cacheSize ?? CACHE_SIZE);
  const timeoutMs = opts.timeoutMs ?? TIMEOUT_MS;

  return {
    async run(cacheKey, prompt, fallback, tidy) {
      const cached = cache.get(cacheKey);
      if (cached) return { text: cached, source: 'ai' };
      if (!opts.generate) return { text: fallback, source: 'fallback' };

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const raw = await Promise.race([
          opts.generate(opts.system, prompt, controller.signal),
          new Promise<never>((_, reject) => controller.signal.addEventListener('abort', () => reject(new Error('timeout')))),
        ]);
        const text = tidy(raw);
        if (!text) return { text: fallback, source: 'fallback' };
        cache.set(cacheKey, text);
        return { text, source: 'ai' };
      } catch (err) {
        // Never forward or log the raw error (it may contain request details). Log only its kind
        // and status code, so operators can tell a bad key from a quota limit or a timeout.
        log.warn(`Gemini call failed: ${failureKind(err)}`);
        return { text: fallback, source: 'fallback' };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
