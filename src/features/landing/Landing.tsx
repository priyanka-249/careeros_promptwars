import { useMemo } from 'react';
import { Link } from 'react-router';
import { useApp, seededDemo } from '../../state/AppContext';
import { catalog, questions } from '../../data';
import { showQuestion } from '../../core/quiz';
import { QuestionCard } from '../../ui/QuestionCard';
import { DEMO_TODAY } from '../../data/demo';
import { findRole } from '../../core/lookup';
import { must } from '../../core/must';
import { buildWeek } from '../../core/planner';
import { acceptWeek, applyCheckIn } from '../../core/checkin';
import { addDays } from '../../core/date';
import { constellationModel } from '../../three/constellationModel';
import { ConstellationView } from '../../three/ConstellationView';
import { Reveal, Words } from '../../ui/effects';
import { ArrowRight, BookOpen, Hammer, PaperPlaneTilt } from '../../ui/icons';
import type { AppState, Profile, Task } from '../../core/types';

const SAMPLE: Profile = {
  name: 'Sample',
  year: 2,
  branch: 'CSE',
  hoursPerWeek: 6,
  interests: { visual: 1, systems: 0.3, data: 0.2, hardware: 0, security: 0, people: 0.6 },
  values: ['creativity', 'earning'],
  skills: { html: 3, css: 2, js: 2, git: 2, ts: 1, testing: 1 },
};

const KIND_ICON = { learn: BookOpen, build: Hammer, apply: PaperPlaneTilt } as const;

/** A fixed sample question for the landing page (nothing is saved). */
const TRY_QUESTION = showQuestion(must(questions.find((q) => q.id === 'js-6') ?? questions[0], 'The question bank is empty'), 'landing');

/** Runs the real rules engine on the demo student: the build task is missed twice. */
function shrinkStory(): { label: string; task: Task }[] {
  let s: AppState = seededDemo();
  const pick = (tasks: Task[]) =>
    must(
      tasks.find((t) => t.kind === 'build'),
      'The demo week has no build task',
    );
  const build3 = pick(must(s.weeks.at(-1), 'The demo has no weeks').tasks);
  const missBuild = (state: AppState, day: string) => {
    const week = must(state.weeks.at(-1), 'The demo has no weeks');
    const statuses = Object.fromEntries(week.tasks.map((t) => [t.id, t.kind === 'build' ? 'missed' : 'done'] as const));
    return applyCheckIn(state, statuses, catalog, day);
  };
  s = missBuild(s, addDays(DEMO_TODAY, 7));
  const w4 = buildWeek(s, catalog, addDays(DEMO_TODAY, 7)).week;
  s = missBuild(acceptWeek(s, w4), addDays(DEMO_TODAY, 14));
  const w5 = buildWeek(s, catalog, addDays(DEMO_TODAY, 14)).week;
  return [
    { label: 'Week 3, planned', task: build3 },
    { label: 'Week 4, missed once', task: pick(w4.tasks) },
    { label: 'Week 5, missed again', task: pick(w5.tasks) },
  ];
}

export default function Landing() {
  const { state, reducedMotion } = useApp();
  const model = useMemo(() => constellationModel(must(findRole(catalog, 'frontend'), 'Missing role: frontend'), SAMPLE, catalog), []);
  const demoWeek = useMemo(() => must(seededDemo().weeks.at(-1), 'The demo has no weeks'), []);
  const story = useMemo(shrinkStory, []);
  const hasPlan = !!state.profile && state.weeks.length > 0;
  const maxHours = Math.max(...story.map((s) => s.task.hours));

  return (
    <div className="page pt-12">
      <section className="hero" aria-labelledby="hero-title">
        <div>
          <h1 id="hero-title" className="hero__title">
            <Words text="From confused to clear," />{' '}
            <span className="accent">
              <Words text="one week at a time." />
            </span>
          </h1>
          <p className="hero__sub">Find the role that fits you, then get a weekly plan that adapts when you fall behind.</p>
          <div className="btn-row">
            {hasPlan ? (
              <Link to="/home" className="btn btn--primary">
                Open my week <ArrowRight className="nudge" size={18} weight="bold" aria-hidden="true" />
              </Link>
            ) : (
              <Link to="/start" className="btn btn--primary">
                Start the quiz <ArrowRight className="nudge" size={18} weight="bold" aria-hidden="true" />
              </Link>
            )}
            <a href="/home?demo=1" className="btn">
              See a demo
            </a>
          </div>
        </div>
        <div className="hero__stage">
          <ConstellationView model={model} reducedMotion={reducedMotion} starfield />
        </div>
      </section>

      <Reveal as="section" className="l-section plan-split" aria-labelledby="s-plan">
        <div>
          <h2 id="s-plan">Your week, decided by rules you can read.</h2>
          <p className="lede">
            Ananya has 6 hours a week and wants frontend work. This is the exact plan CareerOS built for her, with the reason each task made
            the cut.
          </p>
        </div>
        <div className="card plan-preview tilt">
          <div className="card__head">
            <span className="card-title">Week {demoWeek.index}</span>
            <span className="mono muted">
              {demoWeek.tasks.reduce((n, t) => n + t.hours, 0)} of {demoWeek.capacity} h
            </span>
          </div>
          <ul className="tasks">
            {demoWeek.tasks.map((t) => {
              const Icon = KIND_ICON[t.kind];
              return (
                <li key={t.id} className="task">
                  <div className="task__row">
                    <span className="task__check">
                      <Icon size={18} aria-hidden="true" color="var(--ember)" />
                      <span className="task__title">{t.title}</span>
                    </span>
                    <span className="task__hours">{t.hours} h</span>
                  </div>
                  <p className="faint step-note">{t.reason}</p>
                </li>
              );
            })}
          </ul>
          <p className="plan-preview__foot">
            <span>Git didn't fit in 7 hours, so it waits.</span>
          </p>
        </div>
      </Reveal>

      <Reveal as="section" className="l-section plan-split plan-split--flip" aria-labelledby="s-prove">
        <div className="card try-card">
          <QuestionCard question={TRY_QUESTION} label="JavaScript" />
        </div>
        <div>
          <h2 id="s-prove">Don't just claim a skill. Prove it.</h2>
          <p className="lede">
            Five quick questions per skill. Pass, and the skill is verified and levels up, which unlocks what depends on it in your plan.
            Plus one question a day to keep you sharp. Try this one.
          </p>
        </div>
      </Reveal>

      <Reveal as="section" className="l-section" aria-labelledby="s-shrink">
        <h2 id="s-shrink">Fall behind, and the plan gets smaller.</h2>
        <p className="lede">
          Most planners pile missed work on top. CareerOS carries it once, then halves it, so next week is still doable.
        </p>
        <ol className="shrink list-plain">
          {story.map(({ label, task }) => (
            <li key={label} className="shrink__row">
              <span className="shrink__label">{label}</span>
              <div className="shrink__bar" style={{ ['--w' as string]: task.hours / maxHours }}>
                <strong>{task.title.replace(/^Build: /, '')}</strong>
                <span className="mono">{task.hours} h</span>
              </div>
            </li>
          ))}
        </ol>
      </Reveal>

      <Reveal as="section" className="l-section" aria-labelledby="s-rules">
        <h2 id="s-rules">Rules decide. Gemini explains.</h2>
        <div
          className="formula"
          role="img"
          aria-label="Role score equals 0.45 times interest fit, plus 0.2 times head start, plus 0.2 times branch fit, plus 0.15 times values fit"
        >
          <code aria-hidden="true">
            {'score = '}
            <span className="w">0.45</span>
            {' × interest fit\n      + '}
            <span className="w">0.20</span>
            {' × head start\n      + '}
            <span className="w">0.20</span>
            {' × branch fit\n      + '}
            <span className="w">0.15</span>
            {' × values fit'}
          </code>
        </div>
        <div className="duo">
          <div>
            <h3>The rules pick what you do</h3>
            <p>Role match, learning order, deadlines and load are plain formulas. Same answers, offline, and tested.</p>
          </div>
          <div>
            <h3>Gemini tells you why</h3>
            <p>It turns those reasons into a short, personal note. It never changes your plan, and your key never leaves the server.</p>
          </div>
        </div>
      </Reveal>
    </div>
  );
}
