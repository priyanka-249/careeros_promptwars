// Deterministic text used whenever Gemini is unavailable, built only from the rule reasons and
// plan changes. Shared by the browser (offline or API down) and the server (no key, timeout or
// API error), so the student sees the same wording either way.

export function fallbackExplain(reasons: string[], title?: string): string {
  const parts = reasons.filter(Boolean).map((r) => r.replace(/\.$/, ''));
  if (parts.length) return `${parts.join('. ')}.`;
  return `${title ?? 'This'} follows from your profile and your plan.`;
}

export interface CoachFacts {
  name?: string;
  week: number;
  streak: number;
  changes: string[];
  upcoming: string[];
}

/** The rule-based coach message used whenever the AI is unavailable. */
export function fallbackCoach(facts: CoachFacts): string {
  const hi = facts.name ? `${facts.name}, ` : '';
  const change = facts.changes[0] ?? 'Your plan is ready.';
  const streak = facts.streak > 0 ? ` Your streak is ${facts.streak} week${facts.streak === 1 ? '' : 's'}, so keep it going.` : '';
  const tip = facts.upcoming[0] ? ` Tip: start with "${facts.upcoming[0]}" early in the week, while you're fresh.` : '';
  return `${hi}week ${facts.week} is set. ${change}${streak}${tip}`;
}
