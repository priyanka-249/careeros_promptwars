import { ThinkingLevel } from '@google/genai';
import { createLogger } from './logger.js';

const log = createLogger('ai');

/** Pseudo-status for "this model answered too slowly", so it fails over like an overloaded one. */
export const SLOW = 'slow';

/** Statuses where another model may succeed: not found, quota exceeded, overloaded or too slow. */
export const RETRY_ON = new Set<unknown>([404, 429, 500, 502, 503, 504, SLOW]);

/** Model names that support generateContent for this key (names only). */
export async function listModels(apiKey: string, signal: AbortSignal): Promise<string[]> {
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', {
    headers: { 'x-goog-api-key': apiKey },
    signal,
  });
  if (!res.ok) {
    log.warn(`Model lookup failed: HTTP ${res.status}`);
    return [];
  }
  const body = (await res.json()) as { models?: { name?: string; supportedGenerationMethods?: string[] }[] };
  const names = (body.models ?? []).filter((m) => m.supportedGenerationMethods?.includes('generateContent')).map((m) => m.name ?? '');
  // Model names are public, so they are safe to log; this helps pick GEMINI_MODEL by hand.
  log.warn(`Models available for generateContent: ${names.map((n) => n.replace(/^models\//, '')).join(', ') || 'none'}`);
  return names;
}

interface ParsedModel {
  name: string;
  version: number;
  lite: boolean;
  preview: boolean;
}

function parseFlashModel(name: string): ParsedModel | null {
  const m = /^gemini-(\d+(?:\.\d+)?)-flash(-lite)?(-preview(?:-[\w-]+)?)?$/.exec(name);
  return m ? { name, version: Number(m[1]), lite: !!m[2], preview: !!m[3] } : null;
}

/**
 * Plain text Flash models to try, best first, at most four: the newest stable Flash-Lite first
 * (fast and least loaded; plenty for a few plain sentences), then the newest stable Flash, then the
 * next of each. Previews are used only when no stable model exists. Image, audio, TTS and live
 * variants are skipped.
 */
export function rankFlashModels(names: string[]): string[] {
  const parsed = names
    .map((n) => parseFlashModel(n.replace(/^models\//, '')))
    .filter((x): x is ParsedModel => x !== null);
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

/**
 * A safe one-line description of a failure for server logs: "timeout", "HTTP 429 RESOURCE_EXHAUSTED"
 * or the error class name. Only the status number and Google's upper-case status code are kept, never
 * free text, which could echo the request.
 */
export function failureKind(err: unknown): string {
  if (err instanceof Error && err.message === 'timeout') return 'timeout';
  const status = statusOf(err);
  if (typeof status !== 'number') return err instanceof Error ? err.name : 'unknown error';
  const code = /"status"\s*:\s*"([A-Z_]{3,40})"/.exec(err instanceof Error ? err.message : '')?.[1];
  return code ? `HTTP ${status} ${code}` : `HTTP ${status}`;
}

/** The HTTP-like status attached to an SDK error, if any. */
export function statusOf(err: unknown): unknown {
  return (err as { status?: unknown } | null)?.status;
}
