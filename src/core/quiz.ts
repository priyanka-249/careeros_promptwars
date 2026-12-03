// Skill quizzes and the daily question. Pure and deterministic: every random
// choice comes from a seed (skill + date + attempt), never Math.random.

import type { AppState, Catalog, Level, Question } from './types';
import { addDays, daysBetween } from './date';
import { findRole, levelOf } from './lookup';
import { skillGap } from './gap';

const QUIZ_LENGTH = 5;
export const PASS_SCORE = 4; // out of 5
/** A quiz can prove "Comfortable". "Strong" comes from building. */
export const QUIZ_MAX_LEVEL: Level = 2;
/** A pass can raise a skill at most once per this many days. */
const QUIZ_COOLDOWN_DAYS = 7;
const QUIZ_LOG_CAP = 50;
const DAILY_LOG_CAP = 120;

export interface ShownQuestion {
  id: string;
  skill: string;
  q: string;
  options: string[];
  /** Index of the correct option after shuffling. */
  answer: number;
  why: string;
}

export interface QuizGrade {
  score: number;
  total: number;
  passed: boolean;
}

export interface QuizOutcome {
  state: AppState;
  passed: boolean;
  levelBefore: Level;
  levelAfter: Level;
  /** Passed, but the skill was already verified within the cooldown. */
  onCooldown: boolean;
}

// ─── Seeded randomness ─────────────────────────────────────────────────────

/** FNV-1a string hash → 32-bit seed. */
export function hashSeed(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: a tiny, good-enough PRNG. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A deterministic Fisher–Yates shuffle: the same seed always gives the same order. */
export function shuffle<T>(items: readonly T[], seed: string): T[] {
  const out = [...items];
  const rand = rng(hashSeed(seed));
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

/** Shuffle a question's options and remember where the right one went. */
export function showQuestion(q: Question, seed: string): ShownQuestion {
  const order = shuffle([0, 1, 2, 3], `${seed}:${q.id}`);
  return {
    id: q.id,
    skill: q.skill,
    q: q.q,
    options: order.map((i) => q.options[i] as string),
    answer: order.indexOf(0),
    why: q.why,
  };
}

// ─── Skill quizzes ─────────────────────────────────────────────────────────

/** Skill ids that have at least one quiz question. */
export function quizSkills(bank: Question[]): Set<string> {
  return new Set(bank.map((q) => q.skill));
}

/** True if the bank has questions for this skill. */
export function hasQuiz(bank: Question[], skillId: string): boolean {
  return bank.some((q) => q.skill === skillId);
}

/** QUIZ_LENGTH questions for a skill, different for each attempt. */
export function pickQuestions(bank: Question[], skillId: string, seed: string, n = QUIZ_LENGTH): ShownQuestion[] {
  const pool = bank.filter((q) => q.skill === skillId);
  return shuffle(pool, `${skillId}:${seed}`)
    .slice(0, n)
    .map((q) => showQuestion(q, seed));
}

/** Scores answers against the shown questions; passing scales PASS_SCORE to the quiz length. */
export function gradeQuiz(questions: ShownQuestion[], answers: (number | null)[]): QuizGrade {
  const score = questions.filter((q, i) => answers[i] === q.answer).length;
  const total = questions.length;
  return { score, total, passed: total > 0 && score >= Math.ceil((PASS_SCORE / QUIZ_LENGTH) * total) };
}

/** How many times the student has taken this skill quiz today. */
export function attemptsToday(state: AppState, skillId: string, today: string): number {
  return state.quizLog.filter((a) => a.skillId === skillId && a.date === today).length;
}

/** True if a pass within the cooldown already counted for this skill. */
export function onCooldown(state: AppState, skillId: string, today: string): boolean {
  const last = state.verified[skillId];
  return !!last && daysBetween(last, today) < QUIZ_COOLDOWN_DAYS;
}

/**
 * Record a quiz attempt. A pass marks the skill verified and raises it one level,
 * up to Comfortable, at most once per cooldown. A fail changes nothing but the log.
 */
export function applyQuizResult(state: AppState, skillId: string, grade: QuizGrade, today: string): QuizOutcome {
  const profile = state.profile;
  const levelBefore = profile ? levelOf(profile, skillId) : 0;
  const quizLog = [...state.quizLog, { skillId, date: today, score: grade.score, total: grade.total }].slice(-QUIZ_LOG_CAP);
  if (!profile || !grade.passed) {
    return { state: { ...state, quizLog }, passed: false, levelBefore, levelAfter: levelBefore, onCooldown: false };
  }
  const cooling = onCooldown(state, skillId, today);
  const levelAfter = (cooling ? levelBefore : Math.max(levelBefore, Math.min(levelBefore + 1, QUIZ_MAX_LEVEL))) as Level;
  return {
    passed: true,
    levelBefore,
    levelAfter,
    onCooldown: cooling,
    state: {
      ...state,
      quizLog,
      verified: cooling ? state.verified : { ...state.verified, [skillId]: today },
      profile: { ...profile, skills: { ...profile.skills, [skillId]: levelAfter } },
    },
  };
}

/** Skills to suggest a quiz for: this week's learn skills first, then the role gap. */
export function suggestedQuizSkills(state: AppState, catalog: Catalog, bank: Question[], today: string): string[] {
  const role = findRole(catalog, state.targetRoleId);
  if (!state.profile || !role) return [];
  const available = quizSkills(bank);
  const week = state.weeks[state.weeks.length - 1];
  const fromWeek = week?.tasks.filter((t) => t.kind === 'learn').map((t) => t.refId) ?? [];
  const fromGap = skillGap(state.profile, role, catalog.skills).map((g) => g.skillId);
  const out: string[] = [];
  for (const id of [...fromWeek, ...fromGap]) {
    if (!available.has(id) || out.includes(id) || onCooldown(state, id, today)) continue;
    if (levelOf(state.profile, id) >= QUIZ_MAX_LEVEL) continue;
    out.push(id);
  }
  return out;
}

// ─── Daily question ────────────────────────────────────────────────────────

/** Today's question: from the student's role skills that have a quiz, fixed for the day. */
export function dailyQuestion(targetRoleId: string | null, catalog: Catalog, bank: Question[], today: string): ShownQuestion | null {
  const role = findRole(catalog, targetRoleId);
  const available = quizSkills(bank);
  const skills = role ? role.skills.map((s) => s.id).filter((id) => available.has(id)) : [];
  const pool = bank.filter((q) => (skills.length ? skills.includes(q.skill) : true));
  if (pool.length === 0) return null;
  const pick = pool[hashSeed(`daily:${today}`) % pool.length] as Question;
  return showQuestion(pick, `daily:${today}`);
}

/** True once today's daily question has been answered. */
export function answeredToday(state: AppState, today: string): boolean {
  return state.dailyLog.some((d) => d.date === today);
}

/** Records today's daily answer once; later calls the same day change nothing. */
export function answerDaily(state: AppState, today: string, correct: boolean): AppState {
  if (answeredToday(state, today)) return state;
  return { ...state, dailyLog: [...state.dailyLog, { date: today, correct }].slice(-DAILY_LOG_CAP) };
}

/** Consecutive days answered, ending today (or yesterday, if today is still open). */
export function dailyStreak(state: AppState, today: string): number {
  const days = new Set(state.dailyLog.map((d) => d.date));
  let day = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(day)) {
    streak += 1;
    day = addDays(day, -1);
  }
  return streak;
}
