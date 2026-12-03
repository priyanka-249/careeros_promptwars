import { describe, expect, it } from 'vitest';
import { initialDraft, interestsFrom, profileFrom, STEPS, validateStep, type Draft } from '../../src/features/onboarding/draft';
import { resultMessage } from '../../src/features/practice/QuizResult';
import { streakMessage } from '../../src/features/checkin/ReviewStep';
import { pipClass } from '../../src/features/dashboard/GapCard';
import { loadMessage } from '../../src/core/planner';
import { quiz } from '../../src/data';
import type { QuizOutcome } from '../../src/core/quiz';
import type { Week } from '../../src/core/types';
import { makeProfile } from '../helpers';

const draft = (over: Partial<Draft> = {}): Draft => ({ ...initialDraft(null), ...over });

describe('onboarding draft', () => {
  it('starts empty, or from a saved profile', () => {
    expect(initialDraft(null)).toMatchObject({ name: '', year: null, hours: 6, values: [] });
    const p = makeProfile({ name: 'Ravi', year: 3, hoursPerWeek: 10 });
    expect(initialDraft(p)).toMatchObject({ name: 'Ravi', year: 3, hours: 10 });
  });

  it('validates each step with a helpful message', () => {
    expect(validateStep('name', draft())).toMatch(/first name/);
    expect(validateStep('name', draft({ name: 'x'.repeat(41) }))).toMatch(/40 characters/);
    expect(validateStep('name', draft({ name: 'Asha' }))).toBeNull();
    expect(validateStep('year', draft())).toMatch(/year/);
    expect(validateStep('branch', draft())).toMatch(/branch/);
    const q = quiz.questions[0]!.id;
    expect(validateStep(q, draft())).toMatch(/no wrong answer/);
    expect(validateStep(q, draft({ answers: { [q]: 'a' } }))).toBeNull();
    expect(validateStep('values', draft({ values: ['impact'] }))).toMatch(/exactly two/);
    expect(validateStep('hours', draft())).toBeNull();
  });

  it('scores interests from answers, capped at 1', () => {
    const answers = Object.fromEntries(quiz.questions.map((q) => [q.id, 'a' as const]));
    const out = interestsFrom(answers);
    expect(Object.values(out).every((v) => v >= 0 && v <= 1)).toBe(true);
    expect(Object.values(interestsFrom({})).every((v) => v === 0)).toBe(true);
  });

  it('keeps only the first name and fills safe defaults', () => {
    const p = profileFrom(draft({ name: '  Asha Rao  ' }));
    expect(p.name).toBe('Asha');
    expect(p.year).toBe(2);
    expect(p.branch).toBe('CSE');
    expect(STEPS.at(-1)).toBe('skills');
  });
});

describe('screen messages', () => {
  const outcome = (over: Partial<QuizOutcome>): QuizOutcome =>
    ({ passed: true, levelBefore: 1, levelAfter: 1, onCooldown: false, ...over }) as QuizOutcome;

  it('explains every quiz result', () => {
    expect(resultMessage(outcome({ passed: false }))).toMatch(/Nothing is lost/);
    expect(resultMessage(outcome({ levelAfter: 2 }))).toMatch(/Basics → Comfortable/);
    expect(resultMessage(outcome({ onCooldown: true }))).toMatch(/already levelled/);
    expect(resultMessage(outcome({}))).toMatch(/Strong comes from building/);
  });

  it('describes the streak after a check-in', () => {
    expect(streakMessage({ current: 2, freezeUsedLastWeek: true })).toMatch(/Freeze used/);
    expect(streakMessage({ current: 1, freezeUsedLastWeek: false })).toBe('week in a row');
    expect(streakMessage({ current: 3, freezeUsedLastWeek: false })).toBe('weeks in a row');
    expect(streakMessage({ current: 0, freezeUsedLastWeek: false })).toMatch(/fresh start/);
  });

  it('colours skill pips by progress and marks a fresh level-up', () => {
    expect(pipClass(0, 2, 2, false)).toBe('pip pip--done');
    expect(pipClass(0, 1, 3, false)).toBe('pip pip--have');
    expect(pipClass(2, 1, 3, false)).toBe('pip');
    expect(pipClass(0, 1, 3, true)).toBe('pip pip--have pip--up');
  });
});

describe('loadMessage', () => {
  const week = (over: Partial<Week>): Week => ({
    index: 1,
    start: '2026-01-05',
    tasks: [],
    checkedIn: true,
    completion: 0.5,
    capacity: 6,
    ...over,
  });

  it('explains how last week changed this week', () => {
    expect(loadMessage(undefined, 6)).toMatch(/first week/);
    expect(loadMessage(week({ exam: true }), 6)).toMatch(/Exams are over/);
    expect(loadMessage(week({ checkedIn: false }), 6)).toMatch(/didn't check in/);
    expect(loadMessage(week({}), 8)).toMatch(/raised this week to 8 h/);
    expect(loadMessage(week({}), 4)).toMatch(/lighter: 4 h/);
    expect(loadMessage(week({}), 6)).toMatch(/stays at 6 h/);
  });
});
