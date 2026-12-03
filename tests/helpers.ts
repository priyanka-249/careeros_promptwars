import { catalog } from '../src/data';
import { demoState, DEMO_TODAY } from '../src/data/demo';
import { buildWeek } from '../src/core/planner';
import { acceptWeek, applyCheckIn } from '../src/core/checkin';
import { addDays } from '../src/core/date';
import type { AppState, Profile, Task, TaskStatus, Week } from '../src/core/types';

export function makeProfile(over: Partial<Profile> = {}): Profile {
  return {
    name: 'Test',
    year: 2,
    branch: 'CSE',
    hoursPerWeek: 6,
    interests: { visual: 0, systems: 0, data: 0, hardware: 0, security: 0, people: 0 },
    values: [],
    skills: {},
    ...over,
  };
}

export function makeState(over: Partial<AppState> = {}): AppState {
  return {
    version: 1,
    profile: makeProfile(),
    targetRoleId: 'frontend',
    activeProjectId: 'notes-app',
    nextMilestone: 0,
    finishedProjects: [],
    loadFactor: 1,
    weeks: [],
    savedOpportunities: [],
    freezesLeft: 1,
    completionLog: [],
    verified: {},
    quizLog: [],
    dailyLog: [],
    aiCache: {},
    examDates: [],
    settings: { motion: 'system', textSize: 'normal' },
    ...over,
  };
}

export function makeWeek(index: number, completion: number, checkedIn = true, tasks: Task[] = []): Week {
  return { index, start: '2026-11-01', tasks, checkedIn, completion, capacity: 6 };
}

/** The demo student with this week's (week 3) plan accepted. */
export function demoWithWeek(): AppState {
  const s = demoState();
  return acceptWeek(s, buildWeek(s, catalog, DEMO_TODAY).week);
}

/** Hours planned in the current week. */
export function plannedHours(state: AppState): number {
  return state.weeks.at(-1)!.tasks.reduce((n, t) => n + t.hours, 0);
}

/** Accept a week, then check it in with the given status for every task. */
export function runWeek(state: AppState, today: string, status: (kind: string) => TaskStatus): AppState {
  const { week } = buildWeek(state, catalog, today);
  const s = acceptWeek(state, week);
  const statuses = Object.fromEntries(week.tasks.map((t) => [t.id, status(t.kind)]));
  return applyCheckIn(s, statuses, catalog, addDays(today, 7));
}
