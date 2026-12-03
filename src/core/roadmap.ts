// Block 2, Roadmap: the whole path from today to "job-ready" for the target role, not just this week.
// Pure and deterministic: it replays the same rules the weekly planner uses (gap order, prerequisites,
// project choice) over a simulated profile, then lays the steps onto weeks at the student's real pace.

import type { AppState, Catalog, Level, Profile, Role } from './types';
import { must } from './must';
import { addDays } from './date';
import { examInWeek } from './exams';
import { skillGap } from './gap';
import { findProject, findRole, LEVEL_LABELS, levelOf, skillName } from './lookup';
import { capacityFor, EXAM_HOURS, pickProject } from './planner';

export type RoadmapKind = 'learn' | 'build' | 'apply';

export interface RoadmapStep {
  id: string;
  kind: RoadmapKind;
  title: string;
  /** Why this step is here, in plain words. */
  why: string;
  hours: number;
  /** The week (1 = this week) in which the step is expected to be finished. */
  week: number;
  /** ISO date of the end of that week. */
  date: string;
}

export interface RoadmapPhase {
  id: 'now' | 'next' | 'later';
  title: string;
  steps: RoadmapStep[];
}

export interface Roadmap {
  roleTitle: string;
  hoursPerWeek: number;
  steps: RoadmapStep[];
  phases: RoadmapPhase[];
  totalHours: number;
  weeks: number;
  /** End of the last week: when every step should be done at this pace. */
  readyDate: string;
  /** Weeks planned as exam weeks (only EXAM_HOURS of work). */
  examWeeks: number;
}

/** Projects with at least this many finished in total make a portfolio that gets shortlisted. */
export const TARGET_PROJECTS = 2;
const APPLY_HOURS = 2;
const MAX_WEEKS = 156; // 3 years: a hard stop, never reached with real data
const PHASES: { id: RoadmapPhase['id']; title: string; upTo: number }[] = [
  { id: 'now', title: 'Next 4 weeks', upTo: 4 },
  { id: 'next', title: 'Months 2 and 3', upTo: 13 },
  { id: 'later', title: 'After that', upTo: Infinity },
];

type Draft = Omit<RoadmapStep, 'week' | 'date'>;

/** Learn steps, one level at a time, in the planner's order; a blocked skill pulls its prerequisite in first. */
function learnSteps(profile: Profile, role: Role, catalog: Catalog): Draft[] {
  const sim: Profile = { ...profile, skills: { ...profile.skills } };
  const byId = new Map(catalog.skills.map((s) => [s.id, s]));
  const steps: Draft[] = [];
  for (let guard = 0; guard < 80; guard++) {
    const gap = skillGap(sim, role, catalog.skills);
    if (gap.length === 0) break;
    const ready = gap.find((g) => g.ready);
    // Nothing is ready, so the top item is blocked: learn its first missing prerequisite.
    const top = must(gap[0], 'gap is non-empty here');
    const skillId = ready ? ready.skillId : must(top.blockedBy[0], `${top.skillId} is blocked by nothing`);
    const to = Math.min(levelOf(sim, skillId) + 1, 3) as Level;
    sim.skills[skillId] = to;
    const unlocks = ready ? null : top.skillId;
    steps.push({
      id: `learn-${skillId}-${to}`,
      kind: 'learn',
      title: `${skillName(catalog, skillId)} to ${LEVEL_LABELS[to]}`,
      why: unlocks
        ? `Comes first: ${skillName(catalog, unlocks)} builds on it.`
        : `${role.title} needs ${LEVEL_LABELS[role.skills.find((s) => s.id === skillId)?.need ?? to]}.`,
      hours: byId.get(skillId)?.hoursPerLevel ?? 5,
    });
  }
  return steps;
}

/** Remaining milestones of the active project, then new projects until TARGET_PROJECTS are finished. */
function buildSteps(state: AppState, profile: Profile, role: Role, catalog: Catalog): Draft[] {
  const steps: Draft[] = [];
  const planned: string[] = [];
  const active = findProject(catalog, state.activeProjectId);
  if (active) {
    planned.push(active.id);
    active.milestones.slice(state.nextMilestone).forEach((m, i) =>
      steps.push({
        id: `build-${active.id}-${state.nextMilestone + i}`,
        kind: 'build',
        title: `${active.title}: ${m.title}`,
        why: 'Your current project.',
        hours: m.hours,
      }),
    );
  }
  while (state.finishedProjects.length + planned.length < TARGET_PROJECTS) {
    const nextId = pickProject(profile, role, catalog, [...state.finishedProjects, ...planned]);
    const next = findProject(catalog, nextId);
    if (!next) break;
    planned.push(next.id);
    next.milestones.forEach((m, i) =>
      steps.push({
        id: `build-${next.id}-${i}`,
        kind: 'build',
        title: `${next.title}: ${m.title}`,
        why: `A second project shows range to recruiters.`,
        hours: m.hours,
      }),
    );
  }
  return steps;
}

/** Alternate learning and building, as the weekly plan does, so skills are used soon after they're learned. */
function interleave(learn: Draft[], build: Draft[]): Draft[] {
  const out: Draft[] = [];
  for (let i = 0; i < Math.max(learn.length, build.length); i++) {
    const l = learn[i];
    const b = build[i];
    if (l) out.push(l);
    if (b) out.push(b);
  }
  return out;
}

/** A week-by-week path to the target role at the given hours, alternating learning and building; null before onboarding. */
export function buildRoadmap(state: AppState, catalog: Catalog, today: string, hoursPerWeek?: number): Roadmap | null {
  const profile = state.profile;
  const role = findRole(catalog, state.targetRoleId);
  if (!profile || !role) return null;
  const pace = Math.max(1, Math.round(hoursPerWeek ?? capacityFor(profile, state.loadFactor)));

  const drafts = interleave(learnSteps(profile, role, catalog), buildSteps(state, profile, role, catalog));
  drafts.push({
    id: 'apply-internships',
    kind: 'apply',
    title: `Apply to ${role.title} internships`,
    why: 'Your skills and projects now match what internships ask for.',
    hours: APPLY_HOURS,
  });

  // Lay steps onto weeks. A step can span weeks; exam weeks only have EXAM_HOURS.
  const steps: RoadmapStep[] = [];
  let week = 1;
  let left = 0;
  let examWeeks = 0;
  const startWeek = () => {
    const exam = examInWeek(state.examDates, addDays(today, (week - 1) * 7)) !== null;
    if (exam) examWeeks++;
    left = exam ? EXAM_HOURS : pace;
  };
  startWeek();
  for (const d of drafts) {
    let need = d.hours;
    for (;;) {
      if (left === 0) {
        week++;
        startWeek();
      }
      const used = Math.min(need, left);
      need -= used;
      left -= used;
      if (need === 0 || week >= MAX_WEEKS) break;
    }
    steps.push({ ...d, week, date: addDays(today, week * 7 - 1) });
  }
  const weeks = steps.at(-1)?.week ?? 0;

  let from = 0;
  const phases = PHASES.map((p) => {
    const phase = { id: p.id, title: p.title, steps: steps.filter((s) => s.week > from && s.week <= p.upTo) };
    from = p.upTo;
    return phase;
  }).filter((p) => p.steps.length > 0);

  return {
    roleTitle: role.title,
    hoursPerWeek: pace,
    steps,
    phases,
    totalHours: drafts.reduce((n, d) => n + d.hours, 0),
    weeks,
    readyDate: addDays(today, weeks * 7 - 1),
    examWeeks,
  };
}
