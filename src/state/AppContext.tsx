import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AppState, Profile, Role, Week } from '../core/types';
import { findRole } from '../core/lookup';
import { must } from '../core/must';
import { catalog } from '../data';
import { demoState, DEMO_TODAY } from '../data/demo';
import { buildWeek } from '../core/planner';
import { acceptWeek, closeLapsedWeek } from '../core/checkin';
import { addDays, isISODate } from '../core/date';
import {
  browserStorage,
  defaultState,
  DEMO_KEY,
  DEMO_TODAY_KEY,
  loadState,
  MODE_KEY,
  readKey,
  saveState,
  STORAGE_KEY,
  writeKey,
} from './store';

/** The student's real local date. Only the app boundary reads the clock. */
function localToday(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** The demo student with week 3 planned live by the rules engine. */
export function seededDemo(): AppState {
  const s = demoState();
  const { week, changes } = buildWeek(s, catalog, DEMO_TODAY);
  return acceptWeek(s, { ...week, changes });
}

interface Boot {
  demo: boolean;
  state: AppState;
  today: string;
}

/** Decide the mode once at start-up. `?demo=1` reseeds the demo; `?demo=0` leaves it. */
export function boot(): Boot {
  const local = browserStorage('local');
  const session = browserStorage('session');
  const params = new URLSearchParams(window.location.search);
  const flag = params.get('demo');

  if (flag === '1') {
    writeKey(session, MODE_KEY, 'demo');
    const state = seededDemo();
    saveState(local, state, DEMO_KEY);
    writeKey(local, DEMO_TODAY_KEY, DEMO_TODAY);
  } else if (flag === '0') {
    writeKey(session, MODE_KEY, null);
  }
  if (flag !== null) {
    params.delete('demo');
    const qs = params.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`);
  }

  if (readKey(session, MODE_KEY) === 'demo') {
    const savedToday = readKey(local, DEMO_TODAY_KEY);
    const state = loadState(local, DEMO_KEY);
    return {
      demo: true,
      state: state.profile ? state : seededDemo(),
      today: savedToday && isISODate(savedToday) ? savedToday : DEMO_TODAY,
    };
  }
  return { demo: false, state: loadState(local, STORAGE_KEY), today: localToday() };
}

interface AppCtx {
  state: AppState;
  today: string;
  demo: boolean;
  reducedMotion: boolean;
  update: (fn: (s: AppState) => AppState) => void;
  /** Skills whose level just went up, so the constellation can light them. */
  levelUps: string[];
  setLevelUps: (ids: string[]) => void;
  /** A one-off message for the dashboard (e.g. a lapsed week). */
  notice: string | null;
  setNotice: (n: string | null) => void;
  advanceDemoWeek: () => void;
  exitDemo: () => void;
  resetAll: () => void;
}

const Ctx = createContext<AppCtx | null>(null);

export function AppProvider({ initial, children }: { initial: Boot; children: ReactNode }) {
  const [state, setState] = useState<AppState>(initial.state);
  const [today, setToday] = useState(initial.today);
  const [demo, setDemo] = useState(initial.demo);
  const [levelUps, setLevelUps] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [systemReduced, setSystemReduced] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const on = () => setSystemReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const reducedMotion = systemReduced || state.settings.motion === 'reduce';
  useEffect(() => {
    document.documentElement.dataset.motion = reducedMotion ? 'reduce' : 'full';
  }, [reducedMotion]);

  const textSize = state.settings.textSize;
  useEffect(() => {
    document.documentElement.dataset.text = textSize;
  }, [textSize]);

  // Persist every change (demo data under its own key, never over a real student's).
  useEffect(() => {
    saveState(browserStorage('local'), state, demo ? DEMO_KEY : STORAGE_KEY);
  }, [state, demo]);

  // A week left open for 14+ days lapses: its tasks count as missed and a new week starts.
  useEffect(() => {
    const { state: closed, lapsed } = closeLapsedWeek(state, today);
    if (!lapsed || !closed.profile || !closed.targetRoleId) return;
    const { week, changes } = buildWeek(closed, catalog, today);
    setState(acceptWeek(closed, { ...week, changes }));
    setNotice('Welcome back! You missed a check-in, so last week was closed and its open tasks were carried over.');
  }, [state, today]);

  const update = useCallback((fn: (s: AppState) => AppState) => setState((s) => fn(s)), []);

  const advanceDemoWeek = useCallback(() => {
    setToday((t) => {
      const next = addDays(t, 7);
      writeKey(browserStorage('local'), DEMO_TODAY_KEY, next);
      return next;
    });
  }, []);

  const exitDemo = useCallback(() => {
    writeKey(browserStorage('session'), MODE_KEY, null);
    setDemo(false);
    setToday(localToday());
    setState(loadState(browserStorage('local'), STORAGE_KEY));
  }, []);

  const resetAll = useCallback(() => {
    const local = browserStorage('local');
    if (demo) {
      // Resetting the demo restarts it from Ananya's week 3.
      writeKey(local, DEMO_TODAY_KEY, DEMO_TODAY);
      setToday(DEMO_TODAY);
      setState(seededDemo());
      return;
    }
    // "Delete everything" means everything CareerOS stored, the demo copy included.
    for (const key of [STORAGE_KEY, DEMO_KEY, DEMO_TODAY_KEY]) writeKey(local, key, null);
    writeKey(browserStorage('session'), MODE_KEY, null);
    setState(defaultState());
  }, [demo]);

  const value = useMemo<AppCtx>(
    () => ({ state, today, demo, reducedMotion, update, levelUps, setLevelUps, notice, setNotice, advanceDemoWeek, exitDemo, resetAll }),
    [state, today, demo, reducedMotion, update, levelUps, notice, advanceDemoWeek, exitDemo, resetAll],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>');
  return ctx;
}

/** The student's profile. For screens behind RequireProfile, which guarantees one exists. */
export function useProfile(): Profile {
  return must(useApp().state.profile, 'useProfile needs a profile: render this screen inside <RequireProfile>');
}

/** Profile, target role and current week. For screens behind RequirePlan, which guarantees all three. */
export function usePlan(): { profile: Profile; role: Role; week: Week } {
  const { state } = useApp();
  const guard = 'usePlan needs a plan: render this screen inside <RequirePlan>';
  return {
    profile: must(state.profile, guard),
    role: must(findRole(catalog, state.targetRoleId), guard),
    week: must(state.weeks.at(-1), guard),
  };
}
