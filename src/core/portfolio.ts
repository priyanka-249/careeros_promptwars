// Portfolio summary: built only from evidence the app has recorded (quiz passes,
// done milestones, done applications). Nothing is invented or estimated.

import type { AppState, Catalog, Level } from './types';
import { findProject, findRole, LEVEL_LABELS, skillName } from './lookup';
import { appliedOpportunities } from './planner';
import { streakInfo } from './streaks';

export interface PortfolioSkill {
  skillId: string;
  name: string;
  level: Level;
  label: string;
}

export interface PortfolioProject {
  id: string;
  title: string;
  /** Milestones done, and in total. */
  done: number;
  total: number;
  finished: boolean;
  /** Titles of the milestones that are done. */
  milestones: string[];
}

export interface Portfolio {
  name: string;
  branch: string;
  year: number;
  roleTitle: string | null;
  /** Skills proven with a passed quiz, with the date of the pass. */
  verified: (PortfolioSkill & { date: string })[];
  /** Started skills the student rated themselves, not yet proven by a quiz. */
  selfRated: PortfolioSkill[];
  projects: PortfolioProject[];
  applications: { id: string; title: string; org: string }[];
  weeksCheckedIn: number;
  bestStreak: number;
  tasksDone: number;
}

/** A shareable summary of the student's verified skills, projects and consistency; null before onboarding. */
export function buildPortfolio(state: AppState, catalog: Catalog, today: string): Portfolio | null {
  const profile = state.profile;
  if (!profile) return null;

  const skill = (skillId: string): PortfolioSkill => {
    const level = profile.skills[skillId] ?? 0;
    return { skillId, name: skillName(catalog, skillId), level, label: LEVEL_LABELS[level] };
  };
  const verified = Object.entries(state.verified)
    .map(([skillId, date]) => ({ ...skill(skillId), date }))
    .sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
  const selfRated = Object.keys(profile.skills)
    .filter((id) => (profile.skills[id] ?? 0) > 0 && !(id in state.verified))
    .map(skill)
    .sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));

  const projects: PortfolioProject[] = [];
  for (const id of state.finishedProjects) {
    const p = findProject(catalog, id);
    if (p)
      projects.push({
        id,
        title: p.title,
        done: p.milestones.length,
        total: p.milestones.length,
        finished: true,
        milestones: p.milestones.map((m) => m.title),
      });
  }
  const active = findProject(catalog, state.activeProjectId);
  if (active && state.nextMilestone > 0 && !state.finishedProjects.includes(active.id)) {
    const done = active.milestones.slice(0, state.nextMilestone);
    projects.push({
      id: active.id,
      title: active.title,
      done: done.length,
      total: active.milestones.length,
      finished: false,
      milestones: done.map((m) => m.title),
    });
  }

  const applications = [...appliedOpportunities(state.weeks)].flatMap((id) => {
    const o = catalog.opportunities.find((x) => x.id === id);
    return o ? [{ id, title: o.title, org: o.org }] : [];
  });

  return {
    name: profile.name,
    branch: profile.branch,
    year: profile.year,
    roleTitle: findRole(catalog, state.targetRoleId)?.title ?? null,
    verified,
    selfRated,
    projects,
    applications,
    weeksCheckedIn: state.weeks.filter((w) => w.checkedIn).length,
    bestStreak: streakInfo(state.weeks, state.completionLog, today).best,
    tasksDone: state.completionLog.length,
  };
}
