// Fetch wrappers with a timeout. Every failure resolves to the deterministic
// fallback, so the app never breaks when the AI is slow or unavailable.

import { fallbackCoach, fallbackExplain, type CoachRequest, type ExplainRequest } from '../core/explain';

export interface AiText {
  text: string;
  source: 'ai' | 'fallback';
}

const TIMEOUT_MS = 10_000;

async function post(path: string, body: unknown): Promise<AiText | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data: unknown = await res.json();
    if (typeof data === 'object' && data !== null && typeof (data as AiText).text === 'string') {
      const { text, source } = data as AiText;
      return { text: text.slice(0, 1000), source: source === 'ai' ? 'ai' : 'fallback' };
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Asks the server why an item fits; resolves to the local fallback on any failure. */
export async function explain(req: ExplainRequest): Promise<AiText> {
  return (await post('/api/explain', req)) ?? { text: fallbackExplain(req.reasons, req.item.title), source: 'fallback' };
}

/** Asks the server for this week's coach message; resolves to the local fallback on any failure. */
export async function coach(req: CoachRequest): Promise<AiText> {
  return (await post('/api/coach', req)) ?? { text: fallbackCoach(req), source: 'fallback' };
}
