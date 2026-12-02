// §7.5 The week after it is planned: accept the proposal, tick tasks,
// check in (and adapt), or let an untouched week lapse.

import type { AppState, Catalog, Level, Profile, TaskStatus, Week } from './types';
import { daysBetween } from './date';
import { findProject, findRole, levelOf } from './lookup';
import { streakInfo } from './streaks';
import { nextLoadFactor, pickProject, weekCompletion } from './planner';

/** A week left open this many days lapses: its open tasks count as missed. */
const LAPSE_DAYS = 14;

/** Tick or untick a task during the week. Done ticks are logged for the heatmap. */
export function setTaskDone(state: AppState, taskIdToSet: string, done: boolean, today: string): AppState {
  const week = state.weeks[state.weeks.length - 1];
  if (!week || week.checkedIn) return state;
  const task = week.tasks.find((t) => t.id === taskIdToSet);
  if (!task || (task.status === 'done') === done) return state;
  const log = [...state.completionLog];
  if (done) log.push(today);
  else {
    const i = log.lastIndexOf(today);
    if (i >= 0) log.splice(i, 1);
  }
  const tasks = week.tasks.map((t) => (t.id === taskIdToSet ? { ...t, status: (done ? 'done' : 'todo') as TaskStatus } : t));
  return { ...state, completionLog: log, weeks: [...state.weeks.slice(0, -1), { ...week, tasks }] };
}

/**
 * Close the current week with the student's statuses and adapt:
 * load factor, skill levels, project progress, freezes.
 */
export function applyCheckIn(
  state: AppState,
  statuses: Record<string, TaskStatus>,
  catalog: Catalog,
  today: string,
): AppState {
  const week = state.weeks[state.weeks.length - 1];
  if (!week || week.checkedIn || !state.profile) return state;
  const role = findRole(catalog, state.targetRoleId);

  const log = [...state.completionLog];
  const tasks = week.tasks.map((t) => {
    const raw = statuses[t.id] ?? t.status;
    const status: TaskStatus = raw === 'todo' ? 'missed' : raw;
    if (status === 'done' && t.status !== 'done') log.push(today);
    return { ...t, status };
  });
  const completion = weekCompletion(tasks);
  const closed: Week = { ...week, tasks, checkedIn: true, completion };

  // Done learn tasks raise that skill by one level, up to what the role needs.
  const skills: Record<string, Level> = { ...state.profile.skills };
  for (const t of tasks) {
    if (t.kind !== 'learn' || t.status !== 'done') continue;
    const need = role?.skills.find((s) => s.id === t.refId)?.need ?? 3;
    const current = levelOf(state.profile, t.refId);
    if (current < need) skills[t.refId] = Math.min(current + 1, need) as Level;
  }
  const profile: Profile = { ...state.profile, skills };

  // Done build tasks advance the active project; a finished project picks the next.
  let { activeProjectId, nextMilestone } = state;
  let finishedProjects = state.finishedProjects;
  const project = findProject(catalog, activeProjectId);
  const builtCurrent = tasks.some((t) => t.kind === 'build' && t.status === 'done' && t.refId === `${activeProjectId}#${nextMilestone}`);
  if (project && builtCurrent) {
    nextMilestone += 1;
    if (nextMilestone >= project.milestones.length) {
      finishedProjects = [...finishedProjects, project.id];
      activeProjectId = role ? pickProject(profile, role, catalog, finishedProjects) : null;
      nextMilestone = 0;
    }
  }

  const weeks = [...state.weeks.slice(0, -1), closed];
  const next: AppState = {
    ...state,
    profile,
    activeProjectId,
    nextMilestone,
    finishedProjects,
    // An exam week says nothing about the student's normal pace, so the load stays.
    loadFactor: week.exam ? state.loadFactor : nextLoadFactor(state.loadFactor, completion),
    weeks,
    completionLog: log,
  };
  return { ...next, freezesLeft: streakInfo(weeks, log, today).freezesLeft };
}

/** Save an accepted proposal as the new current week. */
export function acceptWeek(state: AppState, week: Week): AppState {
  const weeks = [...state.weeks, week];
  return { ...state, weeks, freezesLeft: streakInfo(weeks, [], week.start).freezesLeft };
}

/**
 * If the student hasn't checked in for 14+ days, the open week lapses: its open
 * tasks count as missed and the load adapts. Returns the state unchanged otherwise.
 */
export function closeLapsedWeek(state: AppState, today: string): { state: AppState; lapsed: boolean } {
  const week = state.weeks[state.weeks.length - 1];
  if (!week || week.checkedIn || daysBetween(week.start, today) < LAPSE_DAYS) return { state, lapsed: false };
  const tasks = week.tasks.map((t) => ({ ...t, status: (t.status === 'done' ? 'done' : 'missed') as TaskStatus }));
  const completion = weekCompletion(tasks);
  const closed: Week = { ...week, tasks, completion, checkedIn: false };
  const weeks = [...state.weeks.slice(0, -1), closed];
  return {
    lapsed: true,
    state: { ...state, weeks, loadFactor: week.exam ? state.loadFactor : nextLoadFactor(state.loadFactor, completion) },
  };
}

/** Is the current week due for a check-in (7+ days old)? */
export function checkInDue(state: AppState, today: string): boolean {
  const week = state.weeks[state.weeks.length - 1];
  return !!week && !week.checkedIn && daysBetween(week.start, today) >= 7;
}
