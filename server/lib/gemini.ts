import { createHash } from 'node:crypto';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

/** Generates text for a prompt. Injected so tests never touch the network. */
export type Generate = (systemInstruction: string, prompt: string, signal: AbortSignal) => Promise<string>;

export const TIMEOUT_MS = 8_000;
const MAX_OUTPUT_TOKENS = 200;
const CACHE_SIZE = 200;

/** Per-model time limit: well inside TIMEOUT_MS, so a slow model leaves time to try the next one. */
export const ATTEMPT_MS = 3_500;
/** Pseudo-status for "this model answered too slowly", so it fails over like an overloaded one. */
const SLOW = 'slow';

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
      config: { systemInstruction, maxOutputTokens: MAX_OUTPUT_TOKENS, temperature: 0.6, thinkingConfig: useThinking ? thinkingFor(name) : undefined, abortSignal: signal },
    });
    return res.text ?? '';
  };

  // A 400 usually means this model doesn't accept our thinking setting: retry once without it.
  const call = async (name: string, systemInstruction: string, prompt: string, signal: AbortSignal) => {
    try {
      return await send(name, systemInstruction, prompt, signal);
    } catch (err) {
      if (!useThinking || (err as { status?: unknown }).status !== 400 || !thinkingFor(name)) throw err;
      useThinking = false;
      console.warn(`[ai] ${name} rejected the thinking setting (${failureKind(err)}); retrying without it.`);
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
          own.signal.addEventListener('abort', () => reject(signal.aborted ? new Error('timeout') : Object.assign(new Error('slow model'), { status: SLOW })), { once: true }),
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
        const status = (err as { status?: unknown }).status;
        if (signal.aborted || !RETRY_ON.has(status as number)) throw err;
        const next = await nextModel(signal);
        if (!next) throw err;
        const why = status === SLOW ? `took over ${attemptMs / 1000} s` : `failed with HTTP ${status}`;
        console.warn(`[ai] Model "${model}" ${why}; trying "${next}". Set GEMINI_MODEL=${next} to skip this.`);
        model = next;
        useThinking = true;
      }
    }
  };
}

/** Model names that support generateContent for this key (names only). */
async function listModels(apiKey: string, signal: AbortSignal): Promise<string[]> {
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', {
    headers: { 'x-goog-api-key': apiKey },
    signal,
  });
  if (!res.ok) {
    console.warn(`[ai] Model lookup failed: HTTP ${res.status}`);
    return [];
  }
  const body = (await res.json()) as { models?: { name?: string; supportedGenerationMethods?: string[] }[] };
  const names = (body.models ?? []).filter((m) => m.supportedGenerationMethods?.includes('generateContent')).map((m) => m.name ?? '');
  // Model names are public, so they are safe to log; this helps pick GEMINI_MODEL by hand.
  console.warn(`[ai] Models available for generateContent: ${names.map((n) => n.replace(/^models\//, '')).join(', ') || 'none'}`);
  return names;
}

/** Statuses where another model may succeed: not found, quota exceeded, overloaded or too slow. */
const RETRY_ON = new Set<unknown>([404, 429, 500, 502, 503, 504, SLOW]);

/**
 * Plain text Flash models to try, best first, at most four: the newest stable Flash-Lite first
 * (fast and least loaded; plenty for a few plain sentences), then the newest stable Flash, then the
 * next of each. Previews are used only when no stable model exists. Image, audio, TTS and live
 * variants are skipped.
 */
export function rankFlashModels(names: string[]): string[] {
  const parsed = names
    .map((n) => n.replace(/^models\//, ''))
    .map((name) => {
      const m = /^gemini-(\d+(?:\.\d+)?)-flash(-lite)?(-preview(?:-[\w-]+)?)?$/.exec(name);
      return m ? { name, version: Number(m[1]), lite: !!m[2], preview: !!m[3] } : null;
    })
    .filter((x): x is { name: string; version: number; lite: boolean; preview: boolean } => x !== null);
  const pool = parsed.some((x) => !x.preview) ? parsed.filter((x) => !x.preview) : parsed;
  pool.sort((x, y) => y.version - x.version);
  const flash = pool.filter((x) => !x.lite).map((x) => x.name);
  const lite = pool.filter((x) => x.lite).map((x) => x.name);
  const ranked: string[] = [];
  for (let i = 0; ranked.length < 4 && (i < flash.length || i < lite.length); i++) {
    const l = lite[i];
    if (l) ranked.push(l);
    const f = flash[i];
    if (f && ranked.length < 4) ranked.push(f);
  }
  return ranked;
}

/** Keep thinking short: Gemini 3 takes a level, 2.5 Flash a token budget; others get the default. */
export function thinkingFor(model: string): { thinkingLevel?: ThinkingLevel; thinkingBudget?: number } | undefined {
  if (/^gemini-3/.test(model) || /latest$/.test(model)) return { thinkingLevel: ThinkingLevel.MINIMAL };
  if (/^gemini-2\.5-flash/.test(model)) return { thinkingBudget: 0 };
  return undefined;
}

/** A small LRU cache: Map keeps insertion order, so the first key is the oldest. */
export class LRU<V> {
  private map = new Map<string, V>();
  constructor(private readonly max: number) {}

  get(key: string): V | undefined {
    const v = this.map.get(key);
    if (v !== undefined) {
      this.map.delete(key);
      this.map.set(key, v);
    }
    return v;
  }

  set(key: string, value: V): void {
    this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.max) {
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) this.map.delete(oldest);
    }
  }

  get size(): number {
    return this.map.size;
  }
}

export function hashKey(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

export interface AiResult {
  text: string;
  source: 'ai' | 'fallback';
}

/**
 * A safe one-line description of a failure for server logs: "timeout", "HTTP 429 RESOURCE_EXHAUSTED"
 * or the error class name. Only the status number and Google's upper-case status code are kept, never
 * free text, which could echo the request.
 */
export function failureKind(err: unknown): string {
  if (err instanceof Error && err.message === 'timeout') return 'timeout';
  const status = (err as { status?: unknown } | null)?.status;
  if (typeof status !== 'number') return err instanceof Error ? err.name : 'unknown error';
  const code = /"status"\s*:\s*"([A-Z_]{3,40})"/.exec(err instanceof Error ? err.message : '')?.[1];
  return code ? `HTTP ${status} ${code}` : `HTTP ${status}`;
}

export interface AiService {
  run(cacheKey: string, prompt: string, fallback: string, tidy: (t: string) => string): Promise<AiResult>;
}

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
        console.warn(`[ai] Gemini call failed: ${failureKind(err)}`);
        return { text: fallback, source: 'fallback' };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
