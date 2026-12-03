// §7.6 Weekly streaks, freezes and the 12-week heatmap.

import type { Week } from './types';
import { addDays } from './date';

const QUALIFY_COMPLETION = 0.5;
const START_FREEZES = 1;
const MAX_FREEZES = 1;
const EARN_FREEZE_EVERY = 4;
const BADGES = [2, 4, 8] as const;
const HEATMAP_DAYS = 84;

export interface HeatCell {
  date: string;
  count: number;
}

export interface StreakInfo {
  current: number;
  best: number;
  freezesLeft: number;
  /** The most recent finished week failed but a freeze kept the streak. */
  freezeUsedLastWeek: boolean;
  /** Badge thresholds reached by the current streak. */
  badges: number[];
  heatmap: HeatCell[];
}

/** A week counts if it was checked in and at least half done. */
function qualifies(week: Week): boolean {
  return week.checkedIn && week.completion >= QUALIFY_COMPLETION;
}

/**
 * Weeks that are over: every checked-in week, plus any earlier week that was
 * never checked in (those count as failed). The last week, if still open, is
 * in progress and not judged yet.
 */
function finishedWeeks(weeks: Week[]): Week[] {
  return weeks.filter((w, i) => w.checkedIn || i < weeks.length - 1);
}

/** Task completions per day for the last HEATMAP_DAYS days, oldest first and ending today. */
export function heatmap(completionLog: string[], today: string): HeatCell[] {
  const counts = new Map<string, number>();
  for (const d of completionLog) counts.set(d, (counts.get(d) ?? 0) + 1);
  const cells: HeatCell[] = [];
  for (let i = HEATMAP_DAYS - 1; i >= 0; i--) {
    const date = addDays(today, -i);
    cells.push({ date, count: counts.get(date) ?? 0 });
  }
  return cells;
}

/**
 * Replays the week history from the start, so freezes are always consistent
 * with it: new students start with 1, earn 1 more after every 4 qualifying
 * weeks (at most 1 banked), and a failed week spends one automatically.
 */
export function streakInfo(weeks: Week[], completionLog: string[], today: string): StreakInfo {
  let current = 0;
  let best = 0;
  let freezes = START_FREEZES;
  let qualifying = 0;
  let freezeUsedLastWeek = false;

  for (const week of finishedWeeks(weeks)) {
    freezeUsedLastWeek = false;
    // An exam week is paused: it neither counts towards the streak nor breaks it.
    if (week.exam) continue;
    if (qualifies(week)) {
      current += 1;
      qualifying += 1;
      if (qualifying % EARN_FREEZE_EVERY === 0) freezes = Math.min(MAX_FREEZES, freezes + 1);
    } else if (freezes > 0) {
      freezes -= 1;
      freezeUsedLastWeek = true;
    } else {
      current = 0;
    }
    best = Math.max(best, current);
  }

  return {
    current,
    best,
    freezesLeft: freezes,
    freezeUsedLastWeek,
    badges: BADGES.filter((b) => current >= b),
    heatmap: heatmap(completionLog, today),
  };
}
