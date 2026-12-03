// §7.3 Opportunity eligibility and ranking.

import type { Opportunity, Profile } from './types';
import { daysBetween, endOfMonth, nextWeekday } from './date';
import { levelOf } from './lookup';

export type OppStatus = 'eligible' | 'stretch';
export type Urgency = 'closing-soon' | 'this-month' | null;

export interface RankedOpp {
  opp: Opportunity;
  status: OppStatus;
  /** Required skills the student hasn't started (level 0). */
  missing: string[];
  /** Days until the deadline or next occurrence; Infinity for rolling. */
  daysLeft: number;
  /** ISO date of the deadline / next occurrence, or null for rolling. */
  dueDate: string | null;
  /** True for a fixed, one-off deadline (only these can be urgent). */
  oneOff: boolean;
  urgency: Urgency;
}

const CLOSING_SOON_DAYS = 7;
export const THIS_MONTH_DAYS = 21;

function dueDateOf(opp: Opportunity, today: string): string | null {
  if (opp.recurring === 'weekly') return nextWeekday(today, opp.weekday ?? 0);
  if (opp.recurring === 'monthly') return endOfMonth(today);
  return opp.deadline;
}

function isOneOff(opp: Opportunity): boolean {
  return !opp.recurring && opp.deadline !== null;
}

function urgencyOf(daysLeft: number, oneOff: boolean): Urgency {
  if (!oneOff) return null;
  if (daysLeft <= CLOSING_SOON_DAYS) return 'closing-soon';
  if (daysLeft <= THIS_MONTH_DAYS) return 'this-month';
  return null;
}

/** Opportunities the student can apply to (eligible, or a stretch missing one skill), eligible first, then soonest deadline. */
export function rankOpportunities(profile: Profile, opps: Opportunity[], today: string): RankedOpp[] {
  const ranked: RankedOpp[] = [];
  for (const opp of opps) {
    const { years, branches, skills } = opp.eligibility;
    if (!years.includes(profile.year)) continue;
    if (branches !== 'any' && !branches.includes(profile.branch)) continue;
    if (opp.deadline && !opp.recurring && daysBetween(today, opp.deadline) < 0) continue;

    const missing = skills.filter((s) => levelOf(profile, s) === 0);
    if (missing.length > 1) continue;

    const dueDate = dueDateOf(opp, today);
    const daysLeft = dueDate ? daysBetween(today, dueDate) : Infinity;
    const oneOff = isOneOff(opp);
    ranked.push({
      opp,
      status: missing.length === 0 ? 'eligible' : 'stretch',
      missing,
      daysLeft,
      dueDate,
      oneOff,
      urgency: urgencyOf(daysLeft, oneOff),
    });
  }
  return ranked.sort((a, b) => {
    if (a.status !== b.status) return a.status === 'eligible' ? -1 : 1;
    if (a.daysLeft === b.daysLeft) return 0;
    return a.daysLeft - b.daysLeft;
  });
}

/** Human label for the time left: "Today", "1 day left", "Open anytime". */
export function daysLeftLabel(r: Pick<RankedOpp, 'daysLeft'>): string {
  if (r.daysLeft === Infinity) return 'Open anytime';
  if (r.daysLeft === 0) return 'Today';
  if (r.daysLeft === 1) return '1 day left';
  return `${r.daysLeft} days left`;
}
