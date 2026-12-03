import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { formatShort } from '../../core/date';
import type { HeatCell, StreakInfo } from '../../core/streaks';
import { CountUp } from '../../ui/effects';
import { Flame, Snowflake, Star } from '../../ui/icons';

function level(count: number): number {
  return count === 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : 3;
}

const cellLabel = (c: HeatCell) => `${formatShort(c.date)}: ${c.count === 0 ? 'no' : c.count} task${c.count === 1 ? '' : 's'} done`;

/** 12 × 7 grid. Roving tabindex: one tab stop, arrow keys move between days. */
function Heatmap({ cells, today }: { cells: HeatCell[]; today: string }) {
  const [active, setActive] = useState(cells.length - 1);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const [caption, setCaption] = useState<string | null>(null);

  const move = (e: KeyboardEvent, i: number) => {
    const delta = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7, Home: -i, End: cells.length - 1 - i }[e.key];
    if (delta === undefined) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(cells.length - 1, i + delta));
    setActive(next);
    refs.current[next]?.focus();
  };

  const total = cells.reduce((n, c) => n + c.count, 0);
  const days = cells.filter((c) => c.count > 0).length;

  return (
    <div>
      <div
        className="heatmap"
        role="group"
        aria-label={`Activity over the last 12 weeks: ${total} tasks done on ${days} days. Use arrow keys to move between days.`}
      >
        {cells.map((c, i) => (
          <button
            key={c.date}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            className="heatmap__cell"
            data-level={level(c.count)}
            data-today={c.date === today}
            // Diagonal wave: column + row decides the entry delay.
            style={{ ['--d' as string]: Math.floor(i / 7) + (i % 7) }}
            tabIndex={i === active ? 0 : -1}
            aria-label={cellLabel(c)}
            onKeyDown={(e) => move(e, i)}
            onFocus={() => {
              setActive(i);
              setCaption(cellLabel(c));
            }}
            onMouseEnter={() => setCaption(cellLabel(c))}
            onMouseLeave={() => setCaption(null)}
            onBlur={() => setCaption(null)}
          />
        ))}
      </div>
      <p className="faint heatmap-caption" aria-hidden="true">
        {caption ?? `${total} tasks done in the last 12 weeks`}
      </p>
    </div>
  );
}

export function StreakCard({ info, today, className = '' }: { info: StreakInfo; today: string; className?: string }) {
  const count = info.current;
  const prev = useRef(count);
  const [burst, setBurst] = useState(false);

  // Burst the flame once when the streak goes up.
  useEffect(() => {
    if (count > prev.current) {
      setBurst(true);
      const t = window.setTimeout(() => setBurst(false), 1000);
      prev.current = count;
      return () => clearTimeout(t);
    }
    prev.current = count;
    return undefined;
  }, [count]);

  return (
    <section className={`card ${className}`} aria-labelledby="streak-title">
      <div className="card__head">
        <h2 id="streak-title" className="card-title">
          Streak
        </h2>
        <span className="freezes" title="A freeze keeps your streak alive through one tough week.">
          {Array.from({ length: Math.max(info.freezesLeft, 0) }, (_, i) => (
            <Snowflake key={i} size={16} weight="bold" aria-hidden="true" />
          ))}
          {info.freezesLeft} freeze{info.freezesLeft === 1 ? '' : 's'}
        </span>
      </div>
      <div className="streak">
        <span className={`flame${burst ? ' flame--burst' : ''}`} aria-hidden="true">
          <Flame size={34} weight="fill" />
        </span>
        <div aria-live="polite">
          <div className="streak__count">
            <CountUp value={info.current} />
          </div>
          <div className="streak__label">week{info.current === 1 ? '' : 's'} in a row</div>
          {info.freezeUsedLastWeek && <p className="faint">Freeze used. Your streak is safe.</p>}
        </div>
      </div>
      <Heatmap cells={info.heatmap} today={today} />
      <ul className="badges" aria-label="Streak badges">
        {[2, 4, 8].map((b) => {
          const earned = info.badges.includes(b);
          return (
            <li key={b} className={`chip${earned ? ' chip--ember' : ''}`}>
              <Star size={13} weight={earned ? 'fill' : 'regular'} aria-hidden="true" />
              {b} weeks
              <span className="visually-hidden">{earned ? ' (earned)' : ' (not yet)'}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
