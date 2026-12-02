import { describe, expect, it } from 'vitest';
import { catalog, questions } from '../../src/data';
import { demoState, DEMO_TODAY } from '../../src/data/demo';
import {
  answerDaily,
  applyQuizResult,
  dailyQuestion,
  dailyStreak,
  gradeQuiz,
  hashSeed,
  pickQuestions,
  shuffle,
  showQuestion,
  suggestedQuizSkills,
} from '../../src/core/quiz';
import { demoWithWeek, makeProfile, makeState } from '../helpers';


describe('seeded shuffling', () => {
  it('is deterministic per seed and keeps every item', () => {
    const a = shuffle([1, 2, 3, 4, 5, 6], 'x');
    expect(shuffle([1, 2, 3, 4, 5, 6], 'x')).toEqual(a);
    expect([...a].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(hashSeed('a')).not.toBe(hashSeed('b'));
  });

  it('tracks where the correct option lands', () => {
    for (const q of questions) {
      const shown = showQuestion(q, 'seed');
      expect(shown.options[shown.answer]).toBe(q.options[0]);
      expect([...shown.options].sort()).toEqual([...q.options].sort());
    }
  });

  it('does not always put the answer first', () => {
    const positions = new Set(questions.map((q) => showQuestion(q, 's').answer));
    expect(positions.size).toBeGreaterThan(2);
  });
});

describe('skill quizzes', () => {
  it('picks 5 distinct questions for one skill, varying by attempt', () => {
    const a = pickQuestions(questions, 'js', 'attempt-1');
    expect(a).toHaveLength(5);
    expect(new Set(a.map((q) => q.id)).size).toBe(5);
    expect(a.every((q) => q.skill === 'js')).toBe(true);
    const b = pickQuestions(questions, 'js', 'attempt-2');
    expect(b.map((q) => q.id).join()).not.toBe(a.map((q) => q.id).join());
  });

  it('passes at 4 of 5', () => {
    const qs = pickQuestions(questions, 'git', 's');
    const right = qs.map((q) => q.answer);
    expect(gradeQuiz(qs, right)).toEqual({ score: 5, total: 5, passed: true });
    expect(gradeQuiz(qs, [...right.slice(0, 4), null])).toMatchObject({ score: 4, passed: true });
    expect(gradeQuiz(qs, [...right.slice(0, 3), null, null])).toMatchObject({ score: 3, passed: false });
    expect(gradeQuiz([], [])).toMatchObject({ passed: false });
  });

  it('a pass verifies the skill and raises it one level', () => {
    const s = demoState(); // js is 1
    const out = applyQuizResult(s, 'js', { score: 5, total: 5, passed: true }, DEMO_TODAY);
    expect(out).toMatchObject({ passed: true, levelBefore: 1, levelAfter: 2, onCooldown: false });
    expect(out.state.profile!.skills.js).toBe(2);
    expect(out.state.verified.js).toBe(DEMO_TODAY);
    expect(out.state.quizLog.at(-1)).toEqual({ skillId: 'js', date: DEMO_TODAY, score: 5, total: 5 });
  });

  it('never raises past Comfortable', () => {
    const s = makeState({ profile: makeProfile({ skills: { git: 2 } }) });
    expect(applyQuizResult(s, 'git', { score: 5, total: 5, passed: true }, DEMO_TODAY).levelAfter).toBe(2);
    const strong = makeState({ profile: makeProfile({ skills: { git: 3 } }) });
    expect(applyQuizResult(strong, 'git', { score: 5, total: 5, passed: true }, DEMO_TODAY).levelAfter).toBe(3);
  });

  it('only counts one pass per skill per 7 days', () => {
    const s = makeState({ profile: makeProfile({ skills: { git: 0 } }) });
    const first = applyQuizResult(s, 'git', { score: 5, total: 5, passed: true }, '2026-12-04').state;
    const again = applyQuizResult(first, 'git', { score: 5, total: 5, passed: true }, '2026-12-08');
    expect(again).toMatchObject({ onCooldown: true, levelAfter: 1 });
    const later = applyQuizResult(first, 'git', { score: 5, total: 5, passed: true }, '2026-12-11');
    expect(later).toMatchObject({ onCooldown: false, levelAfter: 2 });
  });

  it('a fail changes only the log', () => {
    const s = demoState();
    const out = applyQuizResult(s, 'js', { score: 2, total: 5, passed: false }, DEMO_TODAY);
    expect(out.state.profile).toBe(s.profile);
    expect(out.state.verified).toBe(s.verified);
    expect(out.state.quizLog).toHaveLength(s.quizLog.length + 1);
  });

  it('suggests this week’s learn skills first, skipping verified and maxed ones', () => {
    const skills = suggestedQuizSkills(demoWithWeek(), catalog, questions, DEMO_TODAY);
    expect(skills[0]).toBe('js');
    expect(skills).not.toContain('html'); // already Comfortable and verified
    expect(skills).toContain('git');
  });
});

describe('daily question', () => {
  it('is fixed for a day and comes from the role’s skills', () => {
    const s = demoState();
    const a = dailyQuestion(s.targetRoleId, catalog, questions, DEMO_TODAY)!;
    expect(dailyQuestion(s.targetRoleId, catalog, questions, DEMO_TODAY)).toEqual(a);
    expect(['html', 'css', 'js', 'ts', 'react', 'git', 'api']).toContain(a.skill);
  });

  it('records one answer per day and counts the daily streak', () => {
    let s = demoState(); // answered 1, 2, 3 Dec
    expect(dailyStreak(s, DEMO_TODAY)).toBe(3); // today still open
    s = answerDaily(s, DEMO_TODAY, true);
    expect(dailyStreak(s, DEMO_TODAY)).toBe(4);
    expect(answerDaily(s, DEMO_TODAY, false)).toBe(s);
    expect(dailyStreak(s, '2026-12-06')).toBe(0);
  });
});
