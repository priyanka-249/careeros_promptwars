import { useMemo } from 'react';
import { Link } from 'react-router';
import { useApp } from '../../state/AppContext';
import { catalog, questions } from '../../data';
import { biggestLift, readiness } from '../../core/readiness';
import { CountUp } from '../../ui/effects';
import { ArrowUpRight, Gauge } from '../../ui/icons';

export function ReadinessCard({ className = '' }: { className?: string }) {
  const { state, today } = useApp();
  const r = useMemo(() => readiness(state, catalog, questions, today), [state, today]);
  const lift = biggestLift(r);
  const size = 112;
  const rad = 46;
  const c = 2 * Math.PI * rad;

  return (
    <section className={`card readiness ${className}`} aria-labelledby="ready-title">
      <div className="card__head">
        <h2 id="ready-title" className="card-title">
          <Gauge size={18} weight="fill" aria-hidden="true" />
          Readiness
        </h2>
        <span className="faint">A progress signal, not a job guarantee</span>
      </div>
      <div className="readiness__body">
        <div className="readiness__ring" role="img" aria-label={`Readiness ${r.score} out of 100`}>
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
            <circle cx={size / 2} cy={size / 2} r={rad} fill="none" stroke="rgba(255,245,230,0.08)" strokeWidth="9" />
            <circle
              className="ring__arc"
              cx={size / 2}
              cy={size / 2}
              r={rad}
              fill="none"
              stroke="url(#ready-g)"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={`${(r.score / 100) * c} ${c}`}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              style={{ transition: 'stroke-dasharray 900ms var(--ease-out)' }}
            />
            <defs>
              <linearGradient id="ready-g" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#ff9a66" />
                <stop offset="1" stopColor="#ff7438" />
              </linearGradient>
            </defs>
          </svg>
          <span className="readiness__score mono" aria-hidden="true">
            <CountUp value={r.score} from={0} />
          </span>
        </div>
        <ul className="readiness__parts">
          {r.parts.map((p) => (
            <li key={p.id}>
              <div className="readiness__label">
                <span>{p.label}</span>
                <span className="faint mono">{Math.round(p.weight * 100)}%</span>
              </div>
              <div className="readiness__bar" aria-hidden="true">
                <span style={{ width: `${Math.round(p.value * 100)}%` }} />
              </div>
              <span className="visually-hidden">
                {p.label}: {p.detail}, worth {Math.round(p.weight * 100)} percent of the score.
              </span>
              <span className="faint readiness__detail" aria-hidden="true">
                {p.detail}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {lift && lift.value < 1 && (
        <Link to={lift.to} className="readiness__lift">
          <span>
            Biggest lift: {lift.hint} <span className="faint">(up to +{Math.round(lift.weight * (1 - lift.value) * 100)})</span>
          </span>
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      )}
    </section>
  );
}
