// Compact, structured payloads for the AI endpoints (§8), plus the deterministic
// fallbacks used when Gemini is unavailable. Only derived facts and item titles
// from our own data are sent; never free text typed by the student.

import { INTERESTS, type Profile, type Role } from './types';

export type ExplainKind = 'role' | 'task' | 'opportunity';

export interface ExplainRequest {
  kind: ExplainKind;
  profileSummary: string;
  item: { id: string; title: string };
  reasons: string[];
}

export interface CoachRequest {
  name?: string;
  week: number;
  completion: number;
  streak: number;
  changes: string[];
  upcoming: string[];
}

/** A one-line, non-identifying student summary for AI prompts: year, branch, hours, top two interests, goal. */
export function profileSummary(profile: Profile, role?: Role): string {
  const top = [...INTERESTS]
    .sort((a, b) => profile.interests[b] - profile.interests[a])
    .slice(0, 2)
    .join(' and ');
  const target = role ? `, aiming for ${role.title}` : '';
  return `Year ${profile.year} ${profile.branch} student, ${profile.hoursPerWeek} h/week, enjoys ${top} work${target}`;
}

const clip = (s: string, n = 200) => (s.length > n ? s.slice(0, n) : s);

/** Builds an explain request with every field length-capped, so the API never receives oversized input. */
export function explainRequest(kind: ExplainKind, summary: string, item: { id: string; title: string }, reasons: string[]): ExplainRequest {
  return {
    kind,
    profileSummary: clip(summary),
    item: { id: clip(item.id, 80), title: clip(item.title) },
    reasons: reasons.slice(0, 10).map((r) => clip(r)),
  };
}

// The same fallback text the server uses (shared/fallbacks.ts).
export { fallbackCoach, fallbackExplain } from '../../shared/fallbacks';

/** Client-side cache key: the same item with the same reasons is explained once per session. */
export function explainCacheKey(req: ExplainRequest): string {
  return `explain:${req.kind}:${req.item.id}:${req.reasons.join('|')}`;
}
