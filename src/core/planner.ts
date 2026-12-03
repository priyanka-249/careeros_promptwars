// §7.4 Weekly plan. Check-in and adaptation live in checkin.ts.
// buildWeek returns a PROPOSAL; nothing is saved until the UI calls acceptWeek (checkin.ts).

import type { AppState, Catalog, Profile, Role, Task, Week } from './types';
import { skillGap } from './gap';
import { THIS_MONTH_DAYS } from './opportunities';
import { skillName } from './lookup';
import {
  applyTask,
  buildTask,
  effectiveStatus,
  hoursLabel,
  learnTask,
  makeCtx,
  plural,
  shrink,
  stillValid,
  taskId,
  type Ctx,
} from './tasks';

export { appliedOpportunities } from './tasks';

const MIN_CAPACITY = 2;
const LOAD_MIN = 0.5;
const LOAD_MAX = 1.2;
/** An exam week plans a single task of at most this many hours. */
export const EXAM_HOURS = 1;

export interface PlanOptions {
  /** Plan a light exam week: one small task, streak paused, load unchanged. */
  exam?: boolean;
}

export interface WeekProposal {
  week: Week;
  /** What changed from last week, and why, in plain English. */
  changes: string[];
}

/** Hours to plan this week: the student's own hours scaled by the adaptive load factor. */
export function capacityFor(profile: Profile, loadFactor: number): number {
  return Math.max(MIN_CAPACITY, Math.round(profile.hoursPerWeek * loadFactor));
}

/** Hours done (partial counts half) / hours planned. */
export function weekCompletion(tasks: Task[]): number {
  const planned = tasks.reduce((s, t) => s + t.hours, 0);
  if (planned === 0) return 0;
  const done = tasks.reduce((s, t) => s + (t.status === 'done' ? t.hours : t.status === 'partial' ? t.hours / 2 : 0), 0);
  return Math.round((done / planned) * 100) / 100;
}

/** Adapts the load: +10% after a strong week (≥80%), −25% after a weak one (<50%), clamped. */
export function nextLoadFactor(loadFactor: number, completion: number): number {
  let next = loadFactor;
  if (completion >= 0.8) next += 0.1;
  else if (completion < 0.5) next -= 0.25;
  return Math.round(Math.min(LOAD_MAX, Math.max(LOAD_MIN, next)) * 100) / 100;
}

/**
 * The project with the most overlap with the top 5 gap skills (difficulty ≤ 2 for
 * years 1–2). Ties: overlap with all role skills, then lower difficulty, then data order.
 */
export function pickProject(profile: Profile, role: Role, catalog: Catalog, exclude: string[] = []): string | null {
  const topGap = new Set(
    skillGap(profile, role, catalog.skills)
      .slice(0, 5)
      .map((g) => g.skillId),
  );
  const roleSkills = new Set(role.skills.map((s) => s.id));
  let best: { id: string; key: [number, number, number] } | null = null;
  for (const p of catalog.projects) {
    if (exclude.includes(p.id)) continue;
    if (profile.year <= 2 && p.difficulty > 2) continue;
    const gapOverlap = p.skills.filter((s) => topGap.has(s)).length;
    const roleOverlap = p.skills.filter((s) => roleSkills.has(s)).length;
    if (roleOverlap === 0) continue;
    const key: [number, number, number] = [gapOverlap, roleOverlap, -p.difficulty];
    if (!best || compareKeys(key, best.key) > 0) best = { id: p.id, key };
  }
  return best?.id ?? null;
}

function compareKeys(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

// ─── buildWeek ─────────────────────────────────────────────────────────────

/** A week being filled: tracks what is planned and how many hours are left. */
class WeekDraft {
  readonly tasks: Task[] = [];
  readonly changes: string[] = [];
  readonly skills = new Set<string>();
  readonly opps = new Set<string>();
  hasBuild = false;
  constructor(private remaining: number) {}

  fits(t: Task): boolean {
    return t.hours <= this.remaining + 1e-9;
  }

  add(t: Task): void {
    this.tasks.push(t);
    this.remaining -= t.hours;
    if (t.kind === 'learn') this.skills.add(t.refId);
    if (t.kind === 'apply') this.opps.add(t.refId);
    if (t.kind === 'build') this.hasBuild = true;
  }

  /** Adds `t` if it fits; otherwise records why it waits (when a message is given). */
  tryAdd(t: Task, ifNot?: string): boolean {
    if (this.fits(t)) {
      this.add(t);
      return true;
    }
    if (ifNot) this.changes.push(ifNot);
    return false;
  }
}

/** One sentence on how last week went and what that did to this week's hours. */
export function loadMessage(prev: Week | undefined, capacity: number): string {
  if (!prev) return `Your first week: ${hoursLabel(capacity)}, mixing learning and building.`;
  if (prev.exam) return `Exams are over, so you're back to ${hoursLabel(capacity)}.`;
  if (!prev.checkedIn) return `You didn't check in last week, so its open tasks count as missed and this week is ${hoursLabel(capacity)}.`;
  const done = prev.tasks.filter((t) => t.status === 'done').length;
  let load = `so the load stays at ${hoursLabel(capacity)}`;
  if (capacity > prev.capacity) load = `so I raised this week to ${hoursLabel(capacity)}`;
  else if (capacity < prev.capacity) load = `so I made this week lighter: ${hoursLabel(capacity)}`;
  return `You finished ${done} of ${prev.tasks.length} tasks (${Math.round(prev.completion * 100)}%), ${load}.`;
}

/** Steps 1–2: unfinished tasks carry over first; anything carried twice gets smaller. */
function carryOver(ctx: Ctx, prev: Week | undefined, draft: WeekDraft): void {
  for (const t of prev?.tasks ?? []) {
    const status = effectiveStatus(prev as Week, t);
    if ((status !== 'missed' && status !== 'partial') || !stillValid(ctx, t)) continue;
    const next: Task =
      t.carriedOver === 0
        ? { ...t, id: taskId(ctx.index, t.kind, t.refId), status: 'todo', carriedOver: 1, reason: 'Carried over from last week' }
        : shrink(ctx, t);
    if (!draft.tryAdd(next, `${t.title} is paused, as it doesn't fit this week.`)) continue;
    draft.changes.push(
      next.carriedOver === 1
        ? `${t.title} carries over from last week.`
        : `${next.title} is now ${hoursLabel(next.hours)}, small enough to finish.`,
    );
  }
}

/** Step 3.i: a one-off deadline within 7 days goes first. Returns the task added, if any. */
function addUrgentApply(ctx: Ctx, draft: WeekDraft): Task | null {
  const urgent = ctx.ranked.find((r) => r.urgency === 'closing-soon' && !draft.opps.has(r.opp.id) && !ctx.applied.has(r.opp.id));
  if (!urgent) return null;
  const t = applyTask(ctx, urgent);
  if (!draft.tryAdd(t)) return null;
  draft.changes.push(`${urgent.opp.title} closes in ${plural(urgent.daysLeft, 'day')}, so it goes first.`);
  return t;
}

/** Steps 3.ii–3.iv: learn the top ready gap skill, build the next milestone, then learn the next skill. */
function addLearnAndBuild(ctx: Ctx, draft: WeekDraft): void {
  const ready = ctx.gap.filter((g) => g.ready && !draft.skills.has(g.skillId));
  const [first, second] = ready;
  if (first) {
    const reason = first === ctx.gap[0] ? `Biggest gap for ${ctx.role.title}` : `Next ready skill for ${ctx.role.title}`;
    const t = learnTask(ctx, first, reason);
    draft.tryAdd(t, `${skillName(ctx.catalog, first.skillId)} (${hoursLabel(t.hours)}) didn't fit, so it waits.`);
  }
  const build = draft.hasBuild ? null : buildTask(ctx);
  if (build) draft.tryAdd(build, `${build.title} (${hoursLabel(build.hours)}) didn't fit, so it waits.`);
  if (second && !draft.skills.has(second.skillId)) {
    const t = learnTask(ctx, second, `Next ready skill for ${ctx.role.title}`);
    draft.tryAdd(t, `${skillName(ctx.catalog, second.skillId)} (${hoursLabel(t.hours)}) didn't fit, so it waits for next week.`);
  }
}

/** Step 3.v: a non-urgent application this month, if the week has none yet. */
function addMonthlyApply(ctx: Ctx, draft: WeekDraft): void {
  if (draft.tasks.some((t) => t.kind === 'apply')) return;
  const r = ctx.ranked.find((x) => x.daysLeft <= THIS_MONTH_DAYS && !draft.opps.has(x.opp.id) && !ctx.applied.has(x.opp.id));
  if (r) draft.tryAdd(applyTask(ctx, r));
}

/**
 * Proposes next week's plan (§7.4) in priority order: carry-overs, an urgent deadline, the top
 * gap skill, the project milestone, a second skill, then an application. Every change is explained.
 */
export function buildWeek(state: AppState, catalog: Catalog, today: string, options: PlanOptions = {}): WeekProposal {
  const prev = state.weeks[state.weeks.length - 1];
  const index = prev ? prev.index + 1 : 1;
  const ctx = makeCtx(state, catalog, today, index);
  const capacity = capacityFor(ctx.profile, state.loadFactor);
  const draft = new WeekDraft(capacity);

  draft.changes.push(loadMessage(prev, capacity));
  carryOver(ctx, prev, draft);
  const urgentTask = addUrgentApply(ctx, draft);
  addLearnAndBuild(ctx, draft);
  addMonthlyApply(ctx, draft);

  if (options.exam) return examWeek(index, today, urgentTask ?? draft.tasks[0] ?? null, draft.tasks.length);
  const week: Week = { index, start: today, tasks: draft.tasks, checkedIn: false, completion: 0, capacity };
  return { week, changes: draft.changes };
}

/**
 * Exam week: keep only the most important task of the normal plan (a deadline
 * that can't wait, otherwise the first task) and cut it to a small slice.
 */
function examWeek(index: number, today: string, keep: Task | null, planned: number): WeekProposal {
  const tasks: Task[] = [];
  if (keep) {
    tasks.push(
      keep.hours <= EXAM_HOURS
        ? keep
        : { ...keep, hours: EXAM_HOURS, title: `${keep.title} (exam-week slice)`, reason: 'A small slice, so exams come first' },
    );
  }
  const changes = [`Exam week: just ${hoursLabel(EXAM_HOURS)} planned, so you can focus on exams. Your streak is paused, not broken.`];
  const waiting = planned - tasks.length;
  if (waiting > 0) changes.push(`${plural(waiting, 'other task')} wait${waiting === 1 ? 's' : ''} until after exams.`);
  const week: Week = { index, start: today, tasks, checkedIn: false, completion: 0, capacity: EXAM_HOURS, exam: true };
  return { week, changes };
}

// ─── Swap ──────────────────────────────────────────────────────────────────

/** Replace one task in a proposal with the next candidate that fits. */
export function swapTask(state: AppState, week: Week, taskIdToSwap: string, catalog: Catalog, today: string): Week {
  const removed = week.tasks.find((t) => t.id === taskIdToSwap);
  if (!removed) return week;
  const others = week.tasks.filter((t) => t.id !== taskIdToSwap);
  const remaining = week.capacity - others.reduce((s, t) => s + t.hours, 0);
  const ctx = makeCtx({ ...state, weeks: state.weeks }, catalog, today, week.index);
  const inWeek = new Set(week.tasks.map((t) => `${t.kind}:${t.refId}`));

  const pool: Task[] = [];
  for (const g of ctx.gap) if (g.ready) pool.push(learnTask(ctx, g, `Swapped in: a ready skill for ${ctx.role.title}`));
  const build = buildTask(ctx);
  if (build) pool.push({ ...build, reason: `Swapped in: ${build.reason.charAt(0).toLowerCase()}${build.reason.slice(1)}` });
  for (const r of ctx.ranked) {
    if (r.daysLeft <= THIS_MONTH_DAYS && !ctx.applied.has(r.opp.id)) pool.push(applyTask(ctx, r));
  }

  const replacement = pool.find((t) => !inWeek.has(`${t.kind}:${t.refId}`) && t.hours <= remaining + 1e-9);
  if (!replacement) return week;
  const tasks = week.tasks.map((t) => (t.id === taskIdToSwap ? replacement : t));
  return { ...week, tasks };
}
