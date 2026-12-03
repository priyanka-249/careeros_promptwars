// A transparent readiness score: a progress signal, not a job probability.
// Each part is a plain ratio with a fixed weight, and says how to raise it.

import type { AppState, Catalog, Question } from './types';
import { findProject, findRole, levelOf } from './lookup';
import { quizSkills } from './quiz';
import { appliedOpportunities } from './planner';
import { streakInfo } from './streaks';

export type ReadinessPartId = 'skills' | 'verified' | 'projects' | 'consistency' | 'opportunities';

export interface ReadinessPart {
  id: ReadinessPartId;
  label: string;
  weight: number;
  /** 0–1 */
  value: number;
  detail: string;
  hint: string;
  to: string;
}

export interface Readiness {
  score: number;
  parts: ReadinessPart[];
}

export const READINESS_WEIGHTS: Record<ReadinessPartId, number> = {
  skills: 0.4,
  projects: 0.2,
  verified: 0.15,
  consistency: 0.15,
  opportunities: 0.1,
};

const STREAK_TARGET = 4;
const APPLY_TARGET = 2;

/** A 0–100 job-readiness score for the target role, broken into weighted parts, each with a hint and a link to improve it. */
export function readiness(state: AppState, catalog: Catalog, bank: Question[], today: string): Readiness {
  const role = findRole(catalog, state.targetRoleId);
  const profile = state.profile;
  if (!role || !profile) return { score: 0, parts: [] };

  // Skills: levels reached, capped at what the role needs.
  const need = role.skills.reduce((n, s) => n + s.need, 0);
  const have = role.skills.reduce((n, s) => n + Math.min(levelOf(profile, s.id), s.need), 0);
  const skills = need ? have / need : 0;

  // Verified: role skills with a quiz that the student has passed.
  const quizable = role.skills.map((s) => s.id).filter((id) => quizSkills(bank).has(id));
  const verifiedCount = quizable.filter((id) => state.verified[id]).length;
  const verified = quizable.length ? verifiedCount / quizable.length : skills;

  // Projects: milestones done across finished and active projects.
  const finished = state.finishedProjects.map((id) => findProject(catalog, id)).filter((p) => !!p);
  const active = findProject(catalog, state.activeProjectId);
  const doneMilestones = finished.reduce((n, p) => n + p.milestones.length, 0) + (active ? state.nextMilestone : 0);
  const totalMilestones = finished.reduce((n, p) => n + p.milestones.length, 0) + (active?.milestones.length ?? 0);
  const projects = totalMilestones ? doneMilestones / totalMilestones : 0;

  const streak = streakInfo(state.weeks, state.completionLog, today).current;
  const applied = appliedOpportunities(state.weeks).size;

  const parts: ReadinessPart[] = [
    {
      id: 'skills',
      label: 'Skills',
      weight: READINESS_WEIGHTS.skills,
      value: skills,
      detail: `${have} of ${need} levels`,
      hint: 'See the order to learn them in.',
      to: '/roadmap',
    },
    {
      id: 'projects',
      label: 'Projects',
      weight: READINESS_WEIGHTS.projects,
      value: projects,
      detail: `${doneMilestones} of ${totalMilestones} milestones`,
      hint: 'Ship the next project milestone.',
      to: '/home',
    },
    {
      id: 'verified',
      label: 'Verified',
      weight: READINESS_WEIGHTS.verified,
      value: verified,
      detail: quizable.length ? `${verifiedCount} of ${quizable.length} skills proven` : 'No quizzes for this path yet',
      hint: 'Pass a skill quiz.',
      to: '/practice',
    },
    {
      id: 'consistency',
      label: 'Consistency',
      weight: READINESS_WEIGHTS.consistency,
      value: Math.min(streak / STREAK_TARGET, 1),
      detail: `${streak}-week streak`,
      hint: 'Check in every week.',
      to: '/home',
    },
    {
      id: 'opportunities',
      label: 'Opportunities',
      weight: READINESS_WEIGHTS.opportunities,
      value: Math.min(applied / APPLY_TARGET, 1),
      detail: `${applied} applied`,
      hint: 'Apply to something that fits.',
      to: '/opportunities',
    },
  ];
  const score = Math.round(parts.reduce((n, p) => n + p.weight * p.value, 0) * 100);
  return { score, parts };
}

/** The part that would gain the most points if completed. */
export function biggestLift(r: Readiness): ReadinessPart | undefined {
  return [...r.parts].sort((a, b) => b.weight * (1 - b.value) - a.weight * (1 - a.value))[0];
}
