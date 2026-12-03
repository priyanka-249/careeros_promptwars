// "I have X minutes": turns the student's live state into time-boxed action
// cards. Greedy, in priority order, never over the time given.

import type { AppState, Catalog, Question } from './types';
import { findSkill, skillName } from './lookup';
import { rankOpportunities } from './opportunities';
import { answeredToday, suggestedQuizSkills } from './quiz';

export type QuickKind = 'apply' | 'daily' | 'quiz' | 'learn' | 'build';

export interface QuickCard {
  id: string;
  kind: QuickKind;
  title: string;
  minutes: number;
  reason: string;
  /** In-app route, or an external resource URL for learn cards. */
  href: string;
  external?: boolean;
}

export const TIME_OPTIONS = [15, 30, 60, 120] as const;
const APPLY_MIN = 15;
const DAILY_MIN = 2;
const QUIZ_MIN = 10;
const MIN_CHUNK = 15;
const LEARN_CAP = 60;
const BUILD_CAP = 90;

/** Fills a short free slot (in minutes) with the most useful cards: an urgent deadline, the daily question, a quiz, then this week's learn and build work. Returns leftover minutes. */
export function quickPlan(
  state: AppState,
  catalog: Catalog,
  bank: Question[],
  minutes: number,
  today: string,
): { cards: QuickCard[]; spare: number } {
  const cards: QuickCard[] = [];
  let left = minutes;
  const week = state.weeks[state.weeks.length - 1];
  const open = (week?.tasks ?? []).filter((t) => t.status !== 'done');
  const urgent = new Set(
    state.profile
      ? rankOpportunities(state.profile, catalog.opportunities, today)
          .filter((r) => r.urgency === 'closing-soon')
          .map((r) => r.opp.id)
      : [],
  );

  const add = (card: QuickCard) => {
    if (card.minutes > left || card.minutes <= 0) return;
    cards.push(card);
    left -= card.minutes;
  };

  // 1. A deadline this week can't wait.
  for (const t of open.filter((t) => t.kind === 'apply' && urgent.has(t.refId))) {
    add({ id: `apply-${t.refId}`, kind: 'apply', title: t.title, minutes: APPLY_MIN, reason: t.reason, href: '/opportunities' });
  }

  // 2. The daily question: two minutes, keeps the daily streak alive.
  if (!answeredToday(state, today)) {
    add({
      id: 'daily',
      kind: 'daily',
      title: 'Answer today’s question',
      minutes: DAILY_MIN,
      reason: 'Keeps your daily streak going',
      href: '/home#daily',
    });
  }

  // 3. One skill quiz that could prove a level.
  const quizSkill = suggestedQuizSkills(state, catalog, bank, today)[0];
  if (quizSkill) {
    add({
      id: `quiz-${quizSkill}`,
      kind: 'quiz',
      title: `Take the ${skillName(catalog, quizSkill)} quiz`,
      minutes: QUIZ_MIN,
      reason: 'Pass it to verify the skill and level it up',
      href: `/practice/${quizSkill}`,
    });
  }

  // 4–5. Fill the rest with this week's open learn and build work, time-boxed.
  for (const t of [...open.filter((t) => t.kind === 'learn'), ...open.filter((t) => t.kind === 'build')]) {
    const cap = t.kind === 'learn' ? LEARN_CAP : BUILD_CAP;
    const chunk = Math.min(left, cap, Math.round(t.hours * 60));
    if (chunk < MIN_CHUNK) continue;
    const resource = t.kind === 'learn' ? findSkill(catalog, t.refId)?.resources[0] : undefined;
    add({
      id: `${t.kind}-${t.refId}`,
      kind: t.kind,
      title: resource ? `${t.title} with ${resource.title}` : t.title,
      minutes: chunk,
      reason: chunk < t.hours * 60 ? `A ${chunk}-minute slice of this week’s ${t.hours} h task` : t.reason,
      href: resource?.url ?? '/home',
      external: !!resource,
    });
  }

  // 6. Any other open apply task.
  for (const t of open.filter((t) => t.kind === 'apply' && !urgent.has(t.refId))) {
    add({ id: `apply-${t.refId}`, kind: 'apply', title: t.title, minutes: APPLY_MIN, reason: t.reason, href: '/opportunities' });
  }

  return { cards, spare: left };
}
