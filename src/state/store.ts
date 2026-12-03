// Versioned localStorage persistence. Every read and write is wrapped in try/catch:
// private windows, blocked storage or corrupt data all fall back to a safe default.

import type { AppState, Task, Week } from '../core/types';
import { isISODate } from '../core/date';

export const STORAGE_KEY = 'careeros:v1';
export const DEMO_KEY = 'careeros:demo:v1';
export const DEMO_TODAY_KEY = 'careeros:demo:today';
export const MODE_KEY = 'careeros:mode';

export interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** A fresh, empty app state (no profile yet). */
export function defaultState(): AppState {
  return {
    version: 1,
    profile: null,
    targetRoleId: null,
    activeProjectId: null,
    nextMilestone: 0,
    finishedProjects: [],
    loadFactor: 1,
    weeks: [],
    savedOpportunities: [],
    freezesLeft: 1,
    completionLog: [],
    verified: {},
    quizLog: [],
    dailyLog: [],
    aiCache: {},
    examDates: [],
    settings: { motion: 'system', textSize: 'normal' },
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStrArr = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

function isTask(v: unknown): v is Task {
  return (
    isObj(v) &&
    typeof v.id === 'string' &&
    ['learn', 'build', 'apply'].includes(v.kind as string) &&
    typeof v.refId === 'string' &&
    typeof v.title === 'string' &&
    typeof v.hours === 'number' &&
    ['todo', 'done', 'partial', 'missed'].includes(v.status as string)
  );
}

function isWeek(v: unknown): v is Week {
  return (
    isObj(v) &&
    typeof v.index === 'number' &&
    typeof v.start === 'string' &&
    Array.isArray(v.tasks) &&
    v.tasks.every(isTask) &&
    typeof v.checkedIn === 'boolean' &&
    typeof v.completion === 'number' &&
    typeof v.capacity === 'number' &&
    (v.exam === undefined || typeof v.exam === 'boolean')
  );
}

function isProfile(v: unknown): boolean {
  return (
    isObj(v) &&
    typeof v.name === 'string' &&
    typeof v.year === 'number' &&
    typeof v.branch === 'string' &&
    typeof v.hoursPerWeek === 'number' &&
    isObj(v.interests) &&
    isStrArr(v.values) &&
    isObj(v.skills)
  );
}

/** At most this many AI texts are kept in localStorage; the oldest go first. */
export const AI_CACHE_MAX = 100;

/** Keep only string entries, newest last, so a tampered or bloated cache can't break or fill storage. */
export function trimAiCache(cache: Record<string, unknown>): Record<string, string> {
  const entries = Object.entries(cache).filter((e): e is [string, string] => typeof e[1] === 'string');
  return Object.fromEntries(entries.slice(-AI_CACHE_MAX));
}

/** Accept only a well-formed v1 state; anything else becomes the default. */
export function parseState(raw: string | null): AppState {
  if (!raw) return defaultState();
  try {
    const v: unknown = JSON.parse(raw);
    if (!isObj(v) || v.version !== 1) return defaultState();
    if (v.profile !== null && !isProfile(v.profile)) return defaultState();
    if (!Array.isArray(v.weeks) || !v.weeks.every(isWeek)) return defaultState();
    if (!isStrArr(v.completionLog) || !isStrArr(v.savedOpportunities) || !isStrArr(v.finishedProjects)) return defaultState();
    if (typeof v.loadFactor !== 'number' || typeof v.nextMilestone !== 'number') return defaultState();
    const base = defaultState();
    return {
      ...base,
      ...(v as unknown as AppState),
      aiCache: isObj(v.aiCache) ? trimAiCache(v.aiCache) : {},
      // Fields added after v1 shipped: repair rather than reset, so no one loses their plan.
      verified: isObj(v.verified) ? (v.verified as Record<string, string>) : {},
      quizLog: Array.isArray(v.quizLog) ? (v.quizLog as AppState['quizLog']).filter((a) => isObj(a) && typeof a.skillId === 'string') : [],
      dailyLog: Array.isArray(v.dailyLog) ? (v.dailyLog as AppState['dailyLog']).filter((d) => isObj(d) && typeof d.date === 'string') : [],
      examDates: Array.isArray(v.examDates) ? v.examDates.filter((d): d is string => typeof d === 'string' && isISODate(d)) : [],
      settings: {
        motion: isObj(v.settings) && v.settings.motion === 'reduce' ? 'reduce' : 'system',
        textSize: isObj(v.settings) && v.settings.textSize === 'large' ? 'large' : 'normal',
      },
    };
  } catch {
    return defaultState();
  }
}

/** Reads and validates saved state; anything missing or corrupt yields a fresh state. */
export function loadState(storage: KV | null, key = STORAGE_KEY): AppState {
  try {
    return parseState(storage?.getItem(key) ?? null);
  } catch {
    return defaultState();
  }
}

/** Saves state; returns false when storage is unavailable or full. */
export function saveState(storage: KV | null, state: AppState, key = STORAGE_KEY): boolean {
  try {
    storage?.setItem(key, JSON.stringify(state));
    return !!storage;
  } catch {
    return false;
  }
}

/** Reads one key, treating blocked storage as empty. */
export function readKey(storage: KV | null, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** Writes one key (null removes it), ignoring blocked storage. */
export function writeKey(storage: KV | null, key: string, value: string | null): void {
  try {
    if (value === null) storage?.removeItem(key);
    else storage?.setItem(key, value);
  } catch {
    /* storage unavailable: the app keeps working in memory */
  }
}

/** Safe accessors: touching window.localStorage itself can throw when blocked. */
export function browserStorage(kind: 'local' | 'session'): KV | null {
  try {
    const s = kind === 'local' ? window.localStorage : window.sessionStorage;
    const probe = '__careeros_probe__';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}
