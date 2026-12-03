// Task factories for the weekly planner: how each kind of task is made, carried over or shrunk.

import type { AppState, Catalog, Profile, Role, Task, TaskStatus, Week } from './types';
import { skillGap, type GapItem } from './gap';
import { rankOpportunities, type RankedOpp } from './opportunities';
import { findProject, findRole, skillName } from './lookup';

const MAX_LEARN_HOURS = 3;
const APPLY_HOURS = 1;

/** Everything a task factory needs to know about the student and the week being planned. */
export interface Ctx {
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

/** Builds the planning context; throws if the student has no profile or target role yet. */
export function makeCtx(state: AppState, catalog: Catalog, today: string, index: number): Ctx {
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

/** Stable id for a task: unique per week, kind and referenced item. */
export function taskId(index: number, kind: string, refId: string): string {
  return `w${index}-${kind}-${refId}`;
}

/** A learn task for one gap skill, capped so a single skill never fills the week. */
export function learnTask(ctx: Ctx, item: GapItem, reason: string): Task {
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

/** The next milestone of the active project, or null when there is none. */
export function buildTask(ctx: Ctx): Task | null {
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
  const when =
    r.daysLeft === 0 ? 'Closes today' : r.oneOff ? `Closes in ${plural(r.daysLeft, 'day')}` : `Next round in ${plural(r.daysLeft, 'day')}`;
  if (r.status === 'eligible') return `${when} and you're eligible`;
  return `${when}; a stretch, as you haven't started ${r.missing.map((s) => skillName(ctx.catalog, s)).join(', ')}`;
}

/** A one-hour task to apply to a ranked opportunity. */
export function applyTask(ctx: Ctx, r: RankedOpp): Task {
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

/** "1 day", "3 days". */
export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** "3 h". */
export function hoursLabel(h: number): string {
  return `${h} h`;
}

/** Is a carried task still worth doing? */
export function stillValid(ctx: Ctx, t: Task): boolean {
  if (t.kind === 'learn') return ctx.gap.some((g) => g.skillId === t.refId);
  if (t.kind === 'build') return t.refId === `${ctx.state.activeProjectId}#${ctx.state.nextMilestone}`;
  return ctx.ranked.some((r) => r.opp.id === t.refId) && !ctx.applied.has(t.refId);
}

/** A task carried more than once comes back at half size (min 1 h) so it is finishable. */
export function shrink(ctx: Ctx, t: Task): Task {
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
export function effectiveStatus(week: Week, t: Task): TaskStatus {
  if (week.checkedIn) return t.status;
  return t.status === 'done' ? 'done' : 'missed';
}
