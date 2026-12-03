// Block 6, Professional identity: a LinkedIn headline, an "About" paragraph and resume bullets, written
// only from the evidence in the portfolio (quiz passes, finished milestones, applications, streaks).
// Deterministic, so a student can trust that every word is something they actually did.

import type { Catalog } from './types';
import type { Portfolio } from './portfolio';
import { findProject, skillName } from './lookup';

export interface Identity {
  /** LinkedIn allows 220 characters; we keep it short enough to read in search results. */
  headline: string;
  about: string;
  bullets: string[];
  /** What would make the profile stronger, in order. Empty when nothing is missing. */
  gaps: { text: string; to: string }[];
}

export const HEADLINE_MAX = 120;
const YEAR = ['1st', '2nd', '3rd', '4th'];

const list = (items: string[]) => (items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);

/** A LinkedIn-style headline, about text and bullets built from portfolio facts, plus what would make the profile stronger. */
export function buildIdentity(p: Portfolio, catalog: Catalog): Identity {
  const year = YEAR[p.year - 1] ?? `Year ${p.year}`;
  const aspiring = p.roleTitle ? `Aspiring ${p.roleTitle}` : `${p.branch} student`;
  const proven = p.verified.map((s) => s.name);
  const strongest = (proven.length ? proven : p.selfRated.map((s) => s.name)).slice(0, 3);

  let headline = [aspiring, strongest.join(' · '), `${year}-year ${p.branch}`].filter(Boolean).join(' | ');
  if (headline.length > HEADLINE_MAX) headline = [aspiring, `${year}-year ${p.branch}`].join(' | ');

  const finished = p.projects.filter((x) => x.finished);
  const inProgress = p.projects.filter((x) => !x.finished);
  const about = [
    `${year}-year ${p.branch} student${p.roleTitle ? ` working towards ${p.roleTitle}` : ''}.`,
    proven.length ? `Skills proven by quiz: ${list(proven)}.` : '',
    finished.length ? `Built ${list(finished.map((x) => `a ${x.title.toLowerCase()}`))}.` : '',
    inProgress.length ? `Currently building ${list(inProgress.map((x) => `a ${x.title.toLowerCase()}`))}.` : '',
    p.bestStreak >= 2 ? `Learning every week, with a best streak of ${p.bestStreak} weeks.` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const bullets: string[] = [];
  for (const pr of p.projects) {
    const skills = (findProject(catalog, pr.id)?.skills ?? []).map((id) => skillName(catalog, id));
    const using = skills.length ? ` using ${list(skills)}` : '';
    const what = pr.milestones.map((m) => m.charAt(0).toLowerCase() + m.slice(1));
    bullets.push(
      pr.finished
        ? `Built and shipped a ${pr.title.toLowerCase()}${using}: ${list(what)}.`
        : `Building a ${pr.title.toLowerCase()}${using}; ${pr.done} of ${pr.total} milestones done (${list(what)}).`,
    );
  }
  if (proven.length) bullets.push(`Passed CareerOS skill checks in ${list(proven)} (4 of 5 or better).`);
  if (p.bestStreak >= 2 || p.tasksDone >= 5)
    bullets.push(
      `Completed ${p.tasksDone} planned learning and build tasks over ${p.weeksCheckedIn} weekly check-ins (best streak: ${p.bestStreak} weeks).`,
    );
  if (p.applications.length) bullets.push(`Applied to ${list(p.applications.map((a) => a.title))}.`);

  const gaps: Identity['gaps'] = [];
  if (finished.length === 0) gaps.push({ text: 'Finish one project end to end: recruiters look for shipped work.', to: '/home' });
  if (proven.length < 2)
    gaps.push({
      text: `Pass ${2 - proven.length} more skill quiz${proven.length === 1 ? '' : 'zes'} so your skills are proven, not self-rated.`,
      to: '/practice',
    });
  if (p.applications.length === 0) gaps.push({ text: 'Apply to one opportunity that fits you.', to: '/opportunities' });

  return { headline, about, bullets, gaps };
}
