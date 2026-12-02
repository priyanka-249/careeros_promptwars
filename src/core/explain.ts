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

export function profileSummary(profile: Profile, role?: Role): string {
  const top = [...INTERESTS]
    .sort((a, b) => profile.interests[b] - profile.interests[a])
    .slice(0, 2)
    .join(' and ');
  const target = role ? `, aiming for ${role.title}` : '';
  return `Year ${profile.year} ${profile.branch} student, ${profile.hoursPerWeek} h/week, enjoys ${top} work${target}`;
}

const clip = (s: string, n = 200) => (s.length > n ? s.slice(0, n) : s);

export function explainRequest(kind: ExplainKind, summary: string, item: { id: string; title: string }, reasons: string[]): ExplainRequest {
  return {
    kind,
    profileSummary: clip(summary),
    item: { id: clip(item.id, 80), title: clip(item.title) },
    reasons: reasons.slice(0, 10).map((r) => clip(r)),
  };
}

export function fallbackExplain(reasons: string[]): string {
  const parts = reasons.filter(Boolean).map((r) => r.replace(/\.$/, ''));
  return parts.length ? `${parts.join('. ')}.` : 'This follows from your profile and your plan.';
}

export function fallbackCoach(req: CoachRequest): string {
  const hi = req.name ? `${req.name}, ` : '';
  const change = req.changes[0] ?? 'Your plan is ready.';
  const tip = req.upcoming[0] ? ` Tip: start with "${req.upcoming[0]}" early in the week, while you're fresh.` : '';
  const streak = req.streak > 0 ? ` Your streak is ${req.streak} week${req.streak === 1 ? '' : 's'}, so keep it going.` : '';
  return `${hi}week ${req.week} is set. ${change}${streak}${tip}`;
}

export function explainCacheKey(req: ExplainRequest): string {
  return `explain:${req.kind}:${req.item.id}:${req.reasons.join('|')}`;
}
