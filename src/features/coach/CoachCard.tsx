import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../state/AppContext';
import { coach, type AiText } from '../../api/client';
import type { CoachRequest } from '../../core/explain';
import type { Week } from '../../core/types';
import { Words } from '../../ui/effects';
import { Sparkle } from '../../ui/icons';

/** The weekly coach message: requested once per week; Gemini text is cached in state. */
export function CoachCard({
  week,
  prevCompletion,
  streak,
  className = '',
}: {
  week: Week;
  prevCompletion: number;
  streak: number;
  className?: string;
}) {
  const { state, update } = useApp();
  const key = `coach:w${week.index}:${week.start}`;
  const cached = state.aiCache[key];
  const [local, setLocal] = useState<AiText | null>(null);

  const req = useMemo<CoachRequest>(
    () => ({
      name: state.profile?.name || undefined,
      week: week.index,
      completion: prevCompletion,
      streak,
      changes: (week.changes ?? []).slice(0, 10).map((c) => c.slice(0, 200)),
      upcoming: week.tasks.slice(0, 10).map((t) => t.title.slice(0, 200)),
    }),
    [state.profile?.name, week, prevCompletion, streak],
  );

  useEffect(() => {
    if (cached) return;
    let alive = true;
    setLocal(null);
    void coach(req).then((res) => {
      if (!alive) return;
      if (res.source === 'ai') update((s) => ({ ...s, aiCache: { ...s.aiCache, [key]: res.text } }));
      else setLocal(res);
    });
    return () => {
      alive = false;
    };
  }, [cached, key, req, update]);

  const result: AiText | null = cached ? { text: cached, source: 'ai' } : local;

  return (
    <section className={`card coach-card ${className}`} aria-labelledby="coach-title">
      <div className="card__head">
        <h2 id="coach-title" className="card-title">
          <Sparkle size={18} weight="fill" aria-hidden="true" />
          Your coach
        </h2>
        <span className="chip">{result?.source === 'fallback' ? 'Rule-based, AI offline' : 'Gemini'}</span>
      </div>
      <div aria-live="polite" aria-busy={!result}>
        {result ? (
          <p className="coach" key={result.text}>
            <Words text={result.text} />
          </p>
        ) : (
          <div className="skeleton">
            <span className="visually-hidden">Writing your weekly note…</span>
            <span aria-hidden="true" />
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </div>
        )}
      </div>
    </section>
  );
}
