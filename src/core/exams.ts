// Exam calendar: the student enters exam dates once, so check-in can suggest
// an exam week (see buildWeek's exam option) without being asked every time.

import { addDays, isISODate } from './date';

export const MAX_EXAM_DATES = 10;

/** Valid, unique dates from today on, oldest first, at most MAX_EXAM_DATES. */
export function normalizeExamDates(dates: string[], today: string): string[] {
  const kept = new Set(dates.filter((d) => isISODate(d) && d >= today));
  return [...kept].sort().slice(0, MAX_EXAM_DATES);
}

/** The first exam in the 7 days starting on `weekStart`, or null if there is none. */
export function examInWeek(dates: string[], weekStart: string): string | null {
  const weekEnd = addDays(weekStart, 6);
  return [...dates].sort().find((d) => d >= weekStart && d <= weekEnd) ?? null;
}
