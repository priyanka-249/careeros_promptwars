import { Suspense, useEffect, useRef } from 'react';
import { lazyRoute } from './ui/lazyRoute';
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router';
import { useApp } from './state/AppContext';
import { LogoMark } from './ui/icons';
import Landing from './features/landing/Landing';

const Onboarding = lazyRoute(() => import('./features/onboarding/Onboarding'));
const Match = lazyRoute(() => import('./features/match/Match'));
const Dashboard = lazyRoute(() => import('./features/dashboard/Dashboard'));
const Skills = lazyRoute(() => import('./features/skills/Skills'));
const Opportunities = lazyRoute(() => import('./features/opportunities/Opportunities'));
const Settings = lazyRoute(() => import('./features/settings/Settings'));
const Practice = lazyRoute(() => import('./features/practice/Practice'));
const QuizRunner = lazyRoute(() => import('./features/practice/QuizRunner'));
const Portfolio = lazyRoute(() => import('./features/portfolio/Portfolio'));
const Roadmap = lazyRoute(() => import('./features/roadmap/Roadmap'));
const Jobs = lazyRoute(() => import('./features/jobs/Jobs'));

const TITLES: Record<string, string> = {
  '/': 'CareerOS: your weekly career companion',
  '/start': 'Get started · CareerOS',
  '/match': 'Your matches · CareerOS',
  '/home': 'This week · CareerOS',
  '/skills': 'Skill map · CareerOS',
  '/practice': 'Practice · CareerOS',
  '/opportunities': 'Opportunities · CareerOS',
  '/portfolio': 'Portfolio · CareerOS',
  '/roadmap': 'Roadmap · CareerOS',
  '/jobs': 'Get selected · CareerOS',
  '/settings': 'Settings · CareerOS',
};

/** On each route change: update the title and move focus to <main> for screen readers. */
function RouteEffects() {
  const { pathname } = useLocation();
  const first = useRef(true);
  useEffect(() => {
    document.title = TITLES[pathname] ?? 'CareerOS';
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [pathname]);
  return null;
}

function Header() {
  const { state, demo, exitDemo } = useApp();
  const ready = !!state.profile && !!state.targetRoleId;
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Link to={ready ? '/home' : '/'} className="brand">
          <LogoMark />
          CareerOS
        </Link>
        {demo && <span className="demo-badge">Demo</span>}
        <nav className="nav" aria-label="Main">
          {ready ? (
            <>
              <NavLink to="/home">This week</NavLink>
              <NavLink to="/roadmap">Roadmap</NavLink>
              <NavLink to="/practice">Practice</NavLink>
              <NavLink to="/skills">Skills</NavLink>
              <NavLink to="/opportunities">Opportunities</NavLink>
              <NavLink to="/portfolio">Portfolio</NavLink>
              <NavLink to="/jobs">Get selected</NavLink>
              <NavLink to="/settings">Settings</NavLink>
            </>
          ) : (
            <NavLink to="/start">Start</NavLink>
          )}
          {demo && (
            <button type="button" className="btn btn--ghost btn--small" onClick={exitDemo}>
              Exit demo
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}

/** Screens that need a finished onboarding redirect to the right step. */
function RequirePlan({ children }: { children: JSX.Element }) {
  const { state } = useApp();
  if (!state.profile) return <Navigate to="/start" replace />;
  if (!state.targetRoleId || state.weeks.length === 0) return <Navigate to="/match" replace />;
  return children;
}

function RequireProfile({ children }: { children: JSX.Element }) {
  const { state } = useApp();
  if (!state.profile) return <Navigate to="/start" replace />;
  return children;
}

/** Re-keys on navigation so each screen plays its enter animation. */
function RouteFrame({ children }: { children: JSX.Element }) {
  const { pathname } = useLocation();
  return (
    <div key={pathname} className="route">
      {children}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <RouteEffects />
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <Header />
      <main id="main" tabIndex={-1}>
        <Suspense fallback={<div className="page" aria-busy="true" />}>
          <RouteFrame>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/start" element={<Onboarding />} />
              <Route
                path="/match"
                element={
                  <RequireProfile>
                    <Match />
                  </RequireProfile>
                }
              />
              <Route
                path="/home"
                element={
                  <RequirePlan>
                    <Dashboard />
                  </RequirePlan>
                }
              />
              <Route
                path="/skills"
                element={
                  <RequirePlan>
                    <Skills />
                  </RequirePlan>
                }
              />
              <Route
                path="/opportunities"
                element={
                  <RequirePlan>
                    <Opportunities />
                  </RequirePlan>
                }
              />
              <Route
                path="/practice"
                element={
                  <RequirePlan>
                    <Practice />
                  </RequirePlan>
                }
              />
              <Route
                path="/practice/:skillId"
                element={
                  <RequirePlan>
                    <QuizRunner />
                  </RequirePlan>
                }
              />
              <Route
                path="/portfolio"
                element={
                  <RequirePlan>
                    <Portfolio />
                  </RequirePlan>
                }
              />
              <Route
                path="/roadmap"
                element={
                  <RequirePlan>
                    <Roadmap />
                  </RequirePlan>
                }
              />
              <Route
                path="/jobs"
                element={
                  <RequirePlan>
                    <Jobs />
                  </RequirePlan>
                }
              />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </RouteFrame>
        </Suspense>
      </main>
      <footer className="site-footer">
        Your data stays in this browser. Opportunity listings are samples, so check dates on the official sites.
      </footer>
    </BrowserRouter>
  );
}
