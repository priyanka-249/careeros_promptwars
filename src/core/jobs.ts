// Block 7, Internships and jobs: "how do I get selected?". Three parts, all from recorded evidence:
// a selection checklist, the internships the student can apply to now (or nearly), and interview
// answers outlined in the STAR shape (Situation, Task, Action, Result) from their own projects.

import type { AppState, Catalog, Question } from './types';
import type { Portfolio } from './portfolio';
import { rankOpportunities, type RankedOpp } from './opportunities';
import { findRole, levelOf, skillName } from './lookup';
import { quizSkills } from './quiz';
import { streakInfo } from './streaks';

export interface CheckItem {
  id: string;
  label: string;
  done: boolean;
  /** Progress in words ("1 of 2 proven"). */
  detail: string;
  /** Where to make progress. */
  to: string;
}

export interface StarAnswer {
  question: string;
  situation: string;
  task: string;
  action: string;
  result: string;
}

export interface SelectionPlan {
  checklist: CheckItem[];
  doneCount: number;
  internships: RankedOpp[];
  interview: StarAnswer[];
  /** Role skills with a quiz, for technical interview practice. */
  practiceSkills: { id: string; name: string; verified: boolean }[];
}

export const SKILLS_READY_RATIO = 0.7;
export const PRACTICE_TARGET = 5;

/** The "get selected" plan for the target role: a readiness checklist, matching internships, STAR interview answers and quiz practice. Null without a profile or goal. */
export function selectionPlan(
  state: AppState,
  catalog: Catalog,
  bank: Question[],
  portfolio: Portfolio,
  today: string,
): SelectionPlan | null {
  const profile = state.profile;
  const role = findRole(catalog, state.targetRoleId);
  if (!profile || !role) return null;

  const need = role.skills.reduce((n, s) => n + s.need, 0);
  const have = role.skills.reduce((n, s) => n + Math.min(levelOf(profile, s.id), s.need), 0);
  const quizable = role.skills.map((s) => s.id).filter((id) => quizSkills(bank).has(id));
  const proven = quizable.filter((id) => state.verified[id]).length;
  const provenTarget = Math.min(2, quizable.length);
  const best = portfolio.projects.find((p) => p.finished) ?? [...portfolio.projects].sort((a, b) => b.done - a.done)[0];
  const showable = !!best && (best.finished || best.done >= 2);
  const practiced = state.dailyLog.length + state.quizLog.length;

  const checklist: CheckItem[] = [
    {
      id: 'project',
      label: 'A project you can show',
      done: showable,
      detail: best
        ? best.finished
          ? `${best.title}: finished`
          : `${best.title}: ${best.done} of ${best.total} milestones`
        : 'No project steps done yet',
      to: '/home',
    },
    {
      id: 'skills',
      label: `Skills at internship level for ${role.title}`,
      done: need > 0 && have / need >= SKILLS_READY_RATIO,
      detail: `${have} of ${need} levels (${Math.round(SKILLS_READY_RATIO * 100)}% needed)`,
      to: '/roadmap',
    },
    {
      id: 'proven',
      label: 'Core skills proven by quiz',
      done: proven >= provenTarget,
      detail: `${proven} of ${provenTarget} proven`,
      to: '/practice',
    },
    {
      id: 'resume',
      label: 'Resume and LinkedIn text ready',
      done: showable && proven >= 1,
      detail: showable && proven >= 1 ? 'Copy it from Portfolio' : 'Needs a project and one proven skill',
      to: '/portfolio',
    },
    {
      id: 'practice',
      label: 'Interview practice',
      done: practiced >= PRACTICE_TARGET,
      detail: `${Math.min(practiced, PRACTICE_TARGET)} of ${PRACTICE_TARGET} practice sessions`,
      to: '/practice',
    },
    {
      id: 'applied',
      label: 'Applied to at least one opportunity',
      done: portfolio.applications.length > 0,
      detail: `${portfolio.applications.length} applied`,
      to: '/opportunities',
    },
  ];

  const internships = rankOpportunities(profile, catalog.opportunities, today).filter((r) => r.opp.type === 'internship');

  const streak = streakInfo(state.weeks, state.completionLog, today);
  const skillsUsed = best
    ? role.skills
        .map((s) => s.id)
        .filter((id) => levelOf(profile, id) > 0)
        .slice(0, 3)
        .map((id) => skillName(catalog, id))
    : [];
  const projectName = best ? `a ${best.title.toLowerCase()}` : 'a small project';
  const interview: StarAnswer[] = [
    {
      question: 'Tell me about a project you are proud of.',
      situation: `I wanted to get better at ${role.title.toLowerCase()} work, so I built ${projectName}.`,
      task: best ? `Plan it as ${best.total} milestones and ship them one by one.` : 'Pick a project that uses the skills the role needs.',
      action: best?.milestones.length
        ? `I finished: ${best.milestones.join('; ').toLowerCase()}${skillsUsed.length ? `, using ${skillsUsed.join(', ')}` : ''}.`
        : 'Describe the first milestone you finish here.',
      result: best?.finished
        ? 'It is finished and I can show it working.'
        : best
          ? `${best.done} of ${best.total} milestones are done so far.`
          : 'Add the result once the first milestone is done.',
    },
    {
      question: 'How do you manage your time with college and exams?',
      situation: `I have ${profile.hoursPerWeek} hours a week outside classes.`,
      task: 'Keep learning steadily without falling behind in exam weeks.',
      action:
        'I plan one learn, one build and one apply task a week, check in every week, and switch to a single small task in exam weeks.',
      result: streak.best >= 2 ? `My best streak is ${streak.best} weeks in a row.` : 'I am building a weekly streak now.',
    },
    {
      question: `Why ${role.title}?`,
      situation: `I am a ${profile.branch} student, and ${role.title}s ${role.blurb.charAt(0).toLowerCase()}${role.blurb.slice(1)}`,
      task: `Find out whether ${role.title} really suits me, not just guess.`,
      action: 'I compared roles on my interests, current skills, branch and values, then started on the skill gap.',
      result: proven > 0 ? `So far I have proven ${proven} of its skills by quiz.` : 'I am closing the skill gap one level at a time.',
    },
  ];

  const practiceSkills = quizable.map((id) => ({ id, name: skillName(catalog, id), verified: !!state.verified[id] }));

  return { checklist, doneCount: checklist.filter((c) => c.done).length, internships, interview, practiceSkills };
}
