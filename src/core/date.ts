// Date helpers. `today` is always passed in as an ISO date (YYYY-MM-DD) and never
// read from the clock here: that is what makes demo mode and the tests repeatable.
// All maths is done in UTC so time zones and DST can't shift a day.

const DAY_MS = 86_400_000;
const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True only for a real calendar date written as YYYY-MM-DD (rejects 2026-02-30). */
export function isISODate(value: string): boolean {
  const m = ISO_RE.exec(value);
  if (!m) return false;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return toISO(ms) === value;
}

function toMs(iso: string): number {
  const m = ISO_RE.exec(iso);
  if (!m) throw new Error(`Not an ISO date: ${iso}`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function toISO(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** The ISO date `days` after `iso` (negative goes back), computed in UTC. */
export function addDays(iso: string, days: number): string {
  return toISO(toMs(iso) + days * DAY_MS);
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toMs(to) - toMs(from)) / DAY_MS);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekdayOf(iso: string): number {
  return new Date(toMs(iso)).getUTCDay();
}

/** Next date falling on `weekday`; today counts (returns today if it matches). */
export function nextWeekday(today: string, weekday: number): string {
  const diff = (((weekday - weekdayOf(today)) % 7) + 7) % 7;
  return addDays(today, diff);
}

/** Last day of the month that contains `today`. */
export function endOfMonth(today: string): string {
  const d = new Date(toMs(today));
  return toISO(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Mon 30 Nov" */
export function formatShort(iso: string): string {
  const d = new Date(toMs(iso));
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}
