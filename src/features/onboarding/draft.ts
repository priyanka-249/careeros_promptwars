import { quiz } from '../../data';
import { INTERESTS, type Branch, type Interest, type Level, type Profile, type Value, type Year } from '../../core/types';

/** One "would you rather" pick per quiz question id. */
export type Answers = Record<string, 'a' | 'b'>;

/** Everything the wizard collects before it becomes a Profile. */
export interface Draft {
  name: string;
  year: Year | null;
  branch: Branch | null;
  hours: number;
  answers: Answers;
  values: Value[];
  skills: Record<string, Level>;
}

/** Wizard steps in order: four basics, one per interest question, then values and skills. */
export const STEPS = ['name', 'year', 'branch', 'hours', ...quiz.questions.map((q) => q.id), 'values', 'skills'] as const;

const MAX_NAME = 40;

/** Starts a draft from the saved profile, if any, so re-running onboarding keeps known answers. */
export function initialDraft(profile: Profile | null | undefined): Draft {
  return {
    name: profile?.name ?? '',
    year: profile?.year ?? null,
    branch: profile?.branch ?? null,
    hours: profile?.hoursPerWeek ?? 6,
    answers: {},
    values: profile?.values ?? [],
    skills: Object.fromEntries(quiz.ratedSkills.map((id) => [id, profile?.skills[id] ?? 0])) as Record<string, Level>,
  };
}

/** Each answer adds +1 to its interests; dividing by 3 gives 0–1. */
export function interestsFrom(answers: Answers): Record<Interest, number> {
  const out = Object.fromEntries(INTERESTS.map((k) => [k, 0])) as Record<Interest, number>;
  for (const q of quiz.questions) {
    const pick = answers[q.id];
    if (!pick) continue;
    for (const k of q[pick].adds) out[k] += 1;
  }
  for (const k of INTERESTS) out[k] = Math.min(out[k] / 3, 1);
  return out;
}

/** The error to show for the step `key`, or null when the student may move on. */
export function validateStep(key: string, draft: Draft): string | null {
  if (key === 'name') {
    const n = draft.name.trim();
    if (!n) return 'Please enter your first name.';
    if (n.length > MAX_NAME) return `Please keep it to ${MAX_NAME} characters.`;
  }
  if (key === 'year' && !draft.year) return 'Please choose your year.';
  if (key === 'branch' && !draft.branch) return 'Please choose your branch.';
  if (key.startsWith('q') && !draft.answers[key]) return 'Pick the one you would enjoy more. There is no wrong answer.';
  if (key === 'values' && draft.values.length !== 2) return 'Please pick exactly two.';
  return null;
}

/** Turns a completed draft into a Profile, keeping only the first word of the name. */
export function profileFrom(draft: Draft): Profile {
  return {
    name: draft.name.trim().split(/\s+/)[0]?.slice(0, MAX_NAME) ?? '',
    year: draft.year ?? 2,
    branch: draft.branch ?? 'CSE',
    hoursPerWeek: draft.hours,
    interests: interestsFrom(draft.answers),
    values: draft.values,
    skills: draft.skills,
  };
}
