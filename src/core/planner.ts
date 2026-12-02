// §7.4 Weekly plan. Check-in and adaptation live in checkin.ts.
// buildWeek returns a PROPOSAL; nothing is saved until the UI calls acceptWeek (checkin.ts).

import type { AppState, Catalog, Profile, Role, Task, TaskStatus, Week } from './types';
import { skillGap, type GapItem } from './gap';
import { rankOpportunities, THIS_MONTH_DAYS, type RankedOpp } from './opportunities';
import { findProject, findRole, skillName } from './lookup';

const MIN_CAPACITY = 2;
const MAX_LEARN_HOURS = 3;
const APPLY_HOURS = 1;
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
  const topGap = new Set(skillGap(profile, role, catalog.skills).slice(0, 5).map((g) => g.skillId));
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

// ─── Task factories ────────────────────────────────────────────────────────

interface Ctx {
  state: AppState;
  profile: Profile;
  role: Role;
  catalog: Catalog;
  today: string;
  index: number;
  gap: GapItem[];
  ranked: RankedOpp[];
  applied: Set<string>;
}

function makeCtx(state: AppState, catalog: Catalog, today: string, index: number): Ctx {
  const profile = state.profile;
  const role = findRole(catalog, state.targetRoleId);
  if (!profile || !role) throw new Error('A profile and target role are needed to plan a week.');
  return {
    state,
    profile,
    role,
    catalog,
    today,
    index,
    gap: skillGap(profile, role, catalog.skills),
    ranked: rankOpportunities(profile, catalog.opportunities, today),
    applied: appliedOpportunities(state.weeks),
  };
}

/** Opportunities the student already applied to in an earlier week. */
export function appliedOpportunities(weeks: Week[]): Set<string> {
  const ids = new Set<string>();
  for (const w of weeks) for (const t of w.tasks) if (t.kind === 'apply' && t.status === 'done') ids.add(t.refId);
  return ids;
}

function taskId(index: number, kind: string, refId: string): string {
  return `w${index}-${kind}-${refId}`;
}

function learnTask(ctx: Ctx, item: GapItem, reason: string): Task {
  return {
    id: taskId(ctx.index, 'learn', item.skillId),
    kind: 'learn',
    refId: item.skillId,
    title: `Learn ${skillName(ctx.catalog, item.skillId)}`,
    hours: Math.min(item.hours, MAX_LEARN_HOURS),
    status: 'todo',
    carriedOver: 0,
    reason,
  };
}

function buildTask(ctx: Ctx): Task | null {
  const project = findProject(ctx.catalog, ctx.state.activeProjectId);
  const milestone = project?.milestones[ctx.state.nextMilestone];
  if (!project || !milestone) return null;
  const refId = `${project.id}#${ctx.state.nextMilestone}`;
  return {
    id: taskId(ctx.index, 'build', refId),
    kind: 'build',
    refId,
    title: `Build: ${milestone.title}`,
    hours: milestone.hours,
    status: 'todo',
    carriedOver: 0,
    reason: `Next step in your project, ${project.title}`,
  };
}

function applyReason(ctx: Ctx, r: RankedOpp): string {
  const when = r.daysLeft === 0 ? 'Closes today' : r.oneOff ? `Closes in ${plural(r.daysLeft, 'day')}` : `Next round in ${plural(r.daysLeft, 'day')}`;
  if (r.status === 'eligible') return `${when} and you're eligible`;
  return `${when}; a stretch, as you haven't started ${r.missing.map((s) => skillName(ctx.catalog, s)).join(', ')}`;
}

function applyTask(ctx: Ctx, r: RankedOpp): Task {
  return {
    id: taskId(ctx.index, 'apply', r.opp.id),
    kind: 'apply',
    refId: r.opp.id,
    title: `Apply: ${r.opp.title}`,
    hours: APPLY_HOURS,
    status: 'todo',
    carriedOver: 0,
    reason: applyReason(ctx, r),
  };
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

function hoursLabel(h: number): string {
  return `${h} h`;
}

/** Is a carried task still worth doing? */
function stillValid(ctx: Ctx, t: Task): boolean {
  if (t.kind === 'learn') return ctx.gap.some((g) => g.skillId === t.refId);
  if (t.kind === 'build') return t.refId === `${ctx.state.activeProjectId}#${ctx.state.nextMilestone}`;
  return ctx.ranked.some((r) => r.opp.id === t.refId) && !ctx.applied.has(t.refId);
}

function shrink(ctx: Ctx, t: Task): Task {
  const hours = Math.max(1, t.hours / 2);
  let title = t.title;
  if (t.kind === 'learn') title = `Learn ${skillName(ctx.catalog, t.refId)} (smaller step)`;
  if (t.kind === 'build') title = `${t.title.replace(/ \(first half\)$/, '')} (first half)`;
  return {
    ...t,
    id: taskId(ctx.index, t.kind, t.refId),
    title,
    hours,
    status: 'todo',
    carriedOver: t.carriedOver + 1,
    reason: "Made smaller so it's doable",
  };
}

/** Last week's tasks as the planner sees them: a week never checked in counts as all missed. */
function effectiveStatus(week: Week, t: Task): TaskStatus {
  if (week.checkedIn) return t.status;
  return t.status === 'done' ? 'done' : 'missed';
}

// ─── buildWeek ─────────────────────────────────────────────────────────────

export function buildWeek(state: AppState, catalog: Catalog, today: string, options: PlanOptions = {}): WeekProposal {
  const prev = state.weeks[state.weeks.length - 1];
  const index = prev ? prev.index + 1 : 1;
  const ctx = makeCtx(state, catalog, today, index);
  const capacity = capacityFor(ctx.profile, state.loadFactor);

  const tasks: Task[] = [];
  const changes: string[] = [];
  const usedSkills = new Set<string>();
  const usedOpps = new Set<string>();
  let usedBuild = false;
  let remaining = capacity;

  const fits = (t: Task) => t.hours <= remaining + 1e-9;
  const add = (t: Task) => {
    tasks.push(t);
    remaining -= t.hours;
    if (t.kind === 'learn') usedSkills.add(t.refId);
    if (t.kind === 'apply') usedOpps.add(t.refId);
    if (t.kind === 'build') usedBuild = true;
  };

  // How last week went, and what that did to the load.
  if (!prev) {
    changes.push(`Your first week: ${hoursLabel(capacity)}, mixing learning and building.`);
  } else if (prev.exam) {
    changes.push(`Exams are over, so you're back to ${hoursLabel(capacity)}.`);
  } else if (prev.checkedIn) {
    const done = prev.tasks.filter((t) => t.status === 'done').length;
    const load =
      capacity > prev.capacity
        ? `so I raised this week to ${hoursLabel(capacity)}`
        : capacity < prev.capacity
          ? `so I made this week lighter: ${hoursLabel(capacity)}`
          : `so the load stays at ${hoursLabel(capacity)}`;
    changes.push(`You finished ${done} of ${prev.tasks.length} tasks (${Math.round(prev.completion * 100)}%), ${load}.`);
  } else {
    changes.push(`You didn't check in last week, so its open tasks count as missed and this week is ${hoursLabel(capacity)}.`);
  }

  // 1–2. Carry-overs first; anything carried twice gets smaller.
  for (const t of prev?.tasks ?? []) {
    const status = effectiveStatus(prev as Week, t);
    if (status !== 'missed' && status !== 'partial') continue;
    if (!stillValid(ctx, t)) continue;
    const next: Task =
      t.carriedOver === 0
        ? { ...t, id: taskId(index, t.kind, t.refId), status: 'todo', carriedOver: 1, reason: 'Carried over from last week' }
        : shrink(ctx, t);
    if (!fits(next)) {
      changes.push(`${t.title} is paused, as it doesn't fit this week.`);
      continue;
    }
    add(next);
    changes.push(
      next.carriedOver === 1 ? `${t.title} carries over from last week.` : `${next.title} is now ${hoursLabel(next.hours)}, small enough to finish.`,
    );
  }

  // 3.i Urgent apply: one-off deadlines within 7 days only.
  let urgentTask: Task | null = null;
  const urgent = ctx.ranked.find((r) => r.urgency === 'closing-soon' && !usedOpps.has(r.opp.id) && !ctx.applied.has(r.opp.id));
  if (urgent) {
    const t = applyTask(ctx, urgent);
    if (fits(t)) {
      add(t);
      urgentTask = t;
      changes.push(`${urgent.opp.title} closes in ${plural(urgent.daysLeft, 'day')}, so it goes first.`);
    }
  }

  // 3.ii Learn #1: the top ready gap item.
  const ready = ctx.gap.filter((g) => g.ready && !usedSkills.has(g.skillId));
  const first = ready[0];
  if (first) {
    const t = learnTask(ctx, first, first === ctx.gap[0] ? `Biggest gap for ${ctx.role.title}` : `Next ready skill for ${ctx.role.title}`);
    if (fits(t)) add(t);
    else changes.push(`${skillName(catalog, first.skillId)} (${hoursLabel(t.hours)}) didn't fit, so it waits.`);
  }

  // 3.iii Build: the next unfinished milestone of the active project.
  if (!usedBuild) {
    const t = buildTask(ctx);
    if (t) {
      if (fits(t)) add(t);
      else changes.push(`${t.title} (${hoursLabel(t.hours)}) didn't fit, so it waits.`);
    }
  }

  // 3.iv Learn #2: the next ready gap item.
  const second = ready[1];
  if (second && !usedSkills.has(second.skillId)) {
    const t = learnTask(ctx, second, `Next ready skill for ${ctx.role.title}`);
    if (fits(t)) add(t);
    else changes.push(`${skillName(catalog, second.skillId)} (${hoursLabel(t.hours)}) didn't fit, so it waits for next week.`);
  }

  // 3.v Non-urgent apply, if the week has no apply task yet.
  if (!tasks.some((t) => t.kind === 'apply')) {
    const r = ctx.ranked.find((x) => x.daysLeft <= THIS_MONTH_DAYS && !usedOpps.has(x.opp.id) && !ctx.applied.has(x.opp.id));
    if (r) {
      const t = applyTask(ctx, r);
      if (fits(t)) add(t);
    }
  }

  if (options.exam) return examWeek(index, today, urgentTask ?? tasks[0] ?? null, tasks.length);

  const week: Week = { index, start: today, tasks, checkedIn: false, completion: 0, capacity };
  return { week, changes };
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
  const changes = [
    `Exam week: just ${hoursLabel(EXAM_HOURS)} planned, so you can focus on exams. Your streak is paused, not broken.`,
  ];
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
