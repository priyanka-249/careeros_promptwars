import { createHash } from 'node:crypto';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

/** Generates text for a prompt. Injected so tests never touch the network. */
export type Generate = (systemInstruction: string, prompt: string, signal: AbortSignal) => Promise<string>;

const DEFAULT_MODEL = 'gemini-flash-latest';
export const TIMEOUT_MS = 8_000;
const MAX_OUTPUT_TOKENS = 200;
const CACHE_SIZE = 200;

/** The real Gemini client, or null when no key is configured. The key never leaves this module. */
export function geminiGenerator(env: NodeJS.ProcessEnv = process.env): Generate | null {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  const ai = new GoogleGenAI({ apiKey });
  const model = env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  return async (systemInstruction, prompt, signal) => {
    const res = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction,
        maxOutputTokens: MAX_OUTPUT_TOKENS,
        temperature: 0.6,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        abortSignal: signal,
      },
    });
    return res.text ?? '';
  };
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
      } catch {
        // Never forward the raw error (it may contain request details).
        return { text: fallback, source: 'fallback' };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
