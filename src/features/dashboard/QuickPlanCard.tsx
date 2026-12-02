import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useApp } from '../../state/AppContext';
import { catalog, questions } from '../../data';
import { quickPlan, TIME_OPTIONS, type QuickKind } from '../../core/quickplan';
import { ArrowUpRight, BookOpen, Hammer, Lightning, PaperPlaneTilt, Target, Timer } from '../../ui/icons';

const ICON: Record<QuickKind, typeof BookOpen> = { learn: BookOpen, build: Hammer, apply: PaperPlaneTilt, quiz: Target, daily: Lightning };

function label(m: number) {
  return m >= 60 ? `${m / 60} h` : `${m} min`;
}

/** "I have X minutes": time-boxed action cards from the student's live state. */
export function QuickPlanCard({ className = '' }: { className?: string }) {
  const { state, today } = useApp();
  const [minutes, setMinutes] = useState<number>(60);
  const plan = useMemo(() => quickPlan(state, catalog, questions, minutes, today), [state, minutes, today]);

  return (
    <section className={`card quick ${className}`} aria-labelledby="quick-title">
      <div className="card__head">
        <h2 id="quick-title" className="card-title">
          <Timer size={18} weight="fill" aria-hidden="true" />I have some free time
        </h2>
      </div>
      <fieldset className="segmented">
        <legend className="visually-hidden">How much time do you have?</legend>
        {TIME_OPTIONS.map((m) => (
          <label key={m} className="segmented__opt">
            <input type="radio" name="quick-time" checked={minutes === m} onChange={() => setMinutes(m)} />
            <span>{label(m)}</span>
          </label>
        ))}
      </fieldset>

      {plan.cards.length === 0 ? (
        <p className="muted" style={{ marginTop: 16 }}>
          Nothing left that fits in {label(minutes)}. Your week is in good shape.
        </p>
      ) : (
        <ol className="quick__list" aria-live="polite">
          {plan.cards.map((c, i) => {
            const Icon = ICON[c.kind];
            const body = (
              <>
                <span className="quick__num mono" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="quick__main">
                  <span className="quick__title">
                    <Icon size={15} aria-hidden="true" /> {c.title}
                  </span>
                  <span className="faint">{c.reason}</span>
                </span>
                <span className="quick__time mono">{c.minutes} min</span>
                <ArrowUpRight size={16} className="quick__go" aria-hidden="true" />
              </>
            );
            return (
              <li key={c.id}>
                {c.external ? (
                  <a className="quick__item" href={c.href} target="_blank" rel="noopener noreferrer">
                    {body}
                    <span className="visually-hidden"> (opens in a new tab)</span>
                  </a>
                ) : c.href.startsWith('/home#') ? (
                  <a className="quick__item" href={`#${c.href.split('#')[1]}`}>
                    {body}
                  </a>
                ) : (
                  <Link className="quick__item" to={c.href}>
                    {body}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {plan.spare > 0 && plan.cards.length > 0 && <p className="faint" style={{ marginTop: 10 }}>{plan.spare} min spare. Take a break, you earned it.</p>}
    </section>
  );
}
