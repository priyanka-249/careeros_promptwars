// §7.1 Role match.
// score = 0.45·interestFit + 0.20·headStart + 0.20·branchFit + 0.15·valuesFit

import { INTERESTS, type Interest, type Profile, type Role, type Value } from './types';
import { levelOf } from './lookup';

const WEIGHTS = { interest: 0.45, headStart: 0.2, branch: 0.2, values: 0.15 } as const;

export interface RoleFactors {
  interestFit: number;
  headStart: number;
  branchFit: number;
  valuesFit: number;
}

export interface RankedRole {
  role: Role;
  /** 0–100 */
  score: number;
  factors: RoleFactors;
  reasons: string[];
}

const INTEREST_PHRASES: Record<Interest, string> = {
  visual: 'You enjoy building things people see',
  systems: 'You like making systems work fast and well',
  data: 'You like finding patterns in data',
  hardware: 'You enjoy tinkering with real hardware',
  security: 'You like working out how things break',
  people: 'You enjoy working with and for people',
};

const VALUE_PHRASES: Record<Value, string> = {
  stability: 'a steady job',
  creativity: 'making things that are yours',
  impact: 'work that helps people',
  earning: 'earning well early',
};

/** Cosine similarity of two interest vectors (0 when either is all zeros). */
export function cosine(a: Record<Interest, number>, b: Record<Interest, number>): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (const k of INTERESTS) {
    dot += a[k] * b[k];
    na += a[k] * a[k];
    nb += b[k] * b[k];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / Math.sqrt(na * nb);
}

/** Fraction of role skills already at need, with partial credit level/need. */
export function headStart(profile: Profile, role: Role): number {
  if (role.skills.length === 0) return 0;
  const total = role.skills.reduce((sum, s) => sum + (s.need === 0 ? 1 : Math.min(levelOf(profile, s.id) / s.need, 1)), 0);
  return total / role.skills.length;
}

function roleFactors(profile: Profile, role: Role): RoleFactors {
  const shared = profile.values.filter((v) => role.values.includes(v)).length;
  return {
    interestFit: cosine(profile.interests, role.interests),
    headStart: headStart(profile, role),
    branchFit: role.branchFit[profile.branch] ?? 0.5,
    valuesFit: Math.min(shared / 2, 1),
  };
}

function rawScore(f: RoleFactors): number {
  return WEIGHTS.interest * f.interestFit + WEIGHTS.headStart * f.headStart + WEIGHTS.branch * f.branchFit + WEIGHTS.values * f.valuesFit;
}

function reasonsFor(profile: Profile, role: Role, f: RoleFactors): string[] {
  const topInterest = [...INTERESTS].sort(
    (x, y) => profile.interests[y] * role.interests[y] - profile.interests[x] * role.interests[x],
  )[0] as Interest;
  const started = role.skills.filter((s) => levelOf(profile, s.id) > 0).length;
  const sharedValues = profile.values.filter((v) => role.values.includes(v));
  const area = role.title.replace(/ (Developer|Engineer|Analyst|Designer)$/, '');

  const candidates: { weight: number; text: string }[] = [
    { weight: WEIGHTS.interest * f.interestFit, text: INTEREST_PHRASES[topInterest] },
    {
      weight: WEIGHTS.headStart * f.headStart,
      text:
        started > 0
          ? `You've already started ${started} of its ${role.skills.length} skills`
          : 'Every skill here is new, so you start fresh',
    },
    {
      weight: WEIGHTS.branch * f.branchFit,
      text:
        f.branchFit >= 0.8
          ? `Your ${profile.branch} background fits ${area} work well`
          : `Your ${profile.branch} background fits ${area} work`,
    },
    {
      weight: WEIGHTS.values * f.valuesFit,
      text:
        sharedValues.length > 0
          ? `It matches what you value: ${sharedValues.map((v) => VALUE_PHRASES[v]).join(' and ')}`
          : 'It offers a different mix of what you value',
    },
  ];
  return candidates
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 2)
    .map((c) => c.text);
}

function scoreRole(profile: Profile, role: Role): RankedRole {
  const factors = roleFactors(profile, role);
  const score = Math.round(Math.min(Math.max(rawScore(factors), 0), 1) * 100);
  return { role, score, factors, reasons: reasonsFor(profile, role, factors) };
}

/** All roles ranked best first; ties broken by headStart (a quicker win wins). */
export function rankAllRoles(profile: Profile, roles: Role[]): RankedRole[] {
  return roles
    .map((role) => ({ ranked: scoreRole(profile, role), raw: rawScore(roleFactors(profile, role)) }))
    .sort((a, b) => {
      if (Math.abs(b.raw - a.raw) > 1e-9) return b.raw - a.raw;
      return b.ranked.factors.headStart - a.ranked.factors.headStart;
    })
    .map((x) => x.ranked);
}

const FACTORS: { key: keyof RoleFactors; label: string; weight: number }[] = [
  { key: 'interestFit', label: 'Interests', weight: WEIGHTS.interest },
  { key: 'headStart', label: 'Head start', weight: WEIGHTS.headStart },
  { key: 'branchFit', label: 'Branch fit', weight: WEIGHTS.branch },
  { key: 'valuesFit', label: 'Values', weight: WEIGHTS.values },
];

export interface FactorRow {
  key: keyof RoleFactors;
  label: string;
  /** Share of the score this factor can earn (0–1). */
  weight: number;
  /** Points each role earns on this factor, out of weight × 100. */
  points: number[];
  /** Index of the role that earns the most on this factor, or null on a tie. */
  best: number | null;
}

/** Each factor's contribution to every role's score, for a side-by-side comparison. */
export function factorBreakdown(ranked: RankedRole[]): FactorRow[] {
  return FACTORS.map(({ key, label, weight }) => {
    const points = ranked.map((r) => Math.round(weight * r.factors[key] * 100));
    const max = Math.max(...points);
    const leaders = points.filter((p) => p === max).length;
    return { key, label, weight, points, best: leaders === 1 ? points.indexOf(max) : null };
  });
}

/** Top 3 role matches. */
export function scoreRoles(profile: Profile, roles: Role[]): RankedRole[] {
  return rankAllRoles(profile, roles).slice(0, 3);
}
