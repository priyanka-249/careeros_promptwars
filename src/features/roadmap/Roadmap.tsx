import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useApp, useProfile } from '../../state/AppContext';
import { catalog } from '../../data';
import { buildRoadmap, type RoadmapKind } from '../../core/roadmap';
import { capacityFor } from '../../core/planner';
import { formatShort } from '../../core/date';
import { BookOpen, Hammer, PaperPlaneTilt } from '../../ui/icons';

const KIND: Record<RoadmapKind, { label: string; Icon: typeof BookOpen }> = {
  learn: { label: 'Learn', Icon: BookOpen },
  build: { label: 'Build', Icon: Hammer },
  apply: { label: 'Apply', Icon: PaperPlaneTilt },
};

/** Block 2: the whole path to the target role, with a "what if I had more time?" slider. */
export default function Roadmap() {
  const { state, today } = useApp();
  const pace = capacityFor(useProfile(), state.loadFactor);
  const [hours, setHours] = useState(pace);
  const roadmap = useMemo(() => buildRoadmap(state, catalog, today, hours), [state, today, hours]);
  const atPace = useMemo(() => buildRoadmap(state, catalog, today, pace), [state, today, pace]);
  if (!roadmap || !atPace) return null;
  const diff = atPace.weeks - roadmap.weeks;

  return (
    <div className="page roadmap">
      <div className="page-head">
        <div>
          <p className="eyebrow">Your roadmap</p>
          <h1>The road to {roadmap.roleTitle}</h1>
          <p>
            {roadmap.steps.length} steps, about {roadmap.totalHours} hours. At {roadmap.hoursPerWeek} h a week you&apos;re internship-ready
            around <strong>{formatShort(roadmap.readyDate)}</strong> (week {roadmap.weeks}).
          </p>
        </div>
        <Link to="/home" className="btn btn--primary">
          Start this week
        </Link>
      </div>

      <section className="card roadmap__whatif" aria-labelledby="whatif-title">
        <h2 id="whatif-title" className="card-title">
          What if I had more time?
        </h2>
        <label className="field-label" htmlFor="roadmap-hours">
          Hours per week
        </label>
        <input
          id="roadmap-hours"
          className="range"
          type="range"
          min={2}
          max={20}
          step={1}
          value={hours}
          aria-valuetext={`${hours} hours per week`}
          onChange={(e) => setHours(Number(e.target.value))}
        />
        <p aria-live="polite">
          <span className="mono">{hours} h</span> a week:{' '}
          {diff === 0
            ? `ready around ${formatShort(roadmap.readyDate)}, the same as your current pace.`
            : diff > 0
              ? `ready around ${formatShort(roadmap.readyDate)}, ${diff} week${diff === 1 ? '' : 's'} sooner than your current pace.`
              : `ready around ${formatShort(roadmap.readyDate)}, ${-diff} week${diff === -1 ? '' : 's'} later than your current pace.`}
        </p>
        <p className="faint">
          Your plan uses {pace} h a week, from the hours you set and how your check-ins went. This slider only explores; change your hours
          by retaking the quiz.
          {roadmap.examWeeks > 0 &&
            ` ${roadmap.examWeeks} exam week${roadmap.examWeeks === 1 ? '' : 's'} from Settings count as ${'1 h'} each.`}
        </p>
      </section>

      {roadmap.phases.map((phase) => (
        <section key={phase.id} className="roadmap__phase" aria-labelledby={`phase-${phase.id}`}>
          <h2 id={`phase-${phase.id}`}>{phase.title}</h2>
          <ol className="roadmap__steps">
            {phase.steps.map((s) => {
              const { label, Icon } = KIND[s.kind];
              return (
                <li key={s.id} className={`card roadmap__step roadmap__step--${s.kind}`}>
                  <span className="kind">
                    <Icon size={15} aria-hidden="true" />
                    {label}
                  </span>
                  <span className="roadmap__title">{s.title}</span>
                  <span className="faint roadmap__why">{s.why}</span>
                  <span className="mono faint roadmap__when">
                    {s.hours} h · by week {s.week}, {formatShort(s.date)}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      ))}

      <p className="faint">
        An estimate, not a promise: it assumes you finish the planned hours. Every check-in updates it, and missed work comes back smaller.
      </p>
    </div>
  );
}
