import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router';
import { useApp, useProfile } from '../../state/AppContext';
import { catalog, questions } from '../../data';
import { hasQuiz } from '../../core/quiz';
import { Check, Target, XCircle } from '../../ui/icons';
import { rankOpportunities, daysLeftLabel, type OppStatus } from '../../core/opportunities';
import { skillName } from '../../core/lookup';
import { formatShort } from '../../core/date';
import type { OpportunityType } from '../../core/types';

const TABS: { id: OppStatus; label: string }[] = [
  { id: 'eligible', label: 'Eligible' },
  { id: 'stretch', label: 'Stretch' },
];
const TYPES: (OpportunityType | 'all')[] = ['all', 'hackathon', 'internship', 'contest', 'program', 'course'];

export default function Opportunities() {
  const { state, update, today } = useApp();
  const profile = useProfile();
  const [tab, setTab] = useState<OppStatus>('eligible');
  const [type, setType] = useState<OpportunityType | 'all'>('all');
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const ranked = useMemo(() => rankOpportunities(profile, catalog.opportunities, today), [profile, today]);
  const list = ranked.filter((r) => r.status === tab && (type === 'all' || r.opp.type === type));
  const saved = new Set(state.savedOpportunities);

  const onTabKey = (e: KeyboardEvent, i: number) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const next = (i + (e.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length;
    const nextTab = TABS[next];
    if (!nextTab) return;
    setTab(nextTab.id);
    tabRefs.current[next]?.focus();
  };

  const toggleSave = (id: string) =>
    update((s) => ({
      ...s,
      savedOpportunities: s.savedOpportunities.includes(id) ? s.savedOpportunities.filter((x) => x !== id) : [...s.savedOpportunities, id],
    }));

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Hackathons, internships and more</h1>
          <p>
            Filtered for a year {profile.year} {profile.branch} student. Eligible means you have every skill it asks for; stretch means
            you're missing one.
          </p>
        </div>
      </div>

      <div className="toolbar">
        <div className="tabs" role="tablist" aria-label="Eligibility">
          {TABS.map((t, i) => (
            <button
              key={t.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              className="tab"
              aria-selected={tab === t.id}
              aria-controls="opp-panel"
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => setTab(t.id)}
              onKeyDown={(e) => onTabKey(e, i)}
            >
              {t.label} ({ranked.filter((r) => r.status === t.id).length})
            </button>
          ))}
        </div>
        <div>
          <label htmlFor="type-filter" className="visually-hidden">
            Filter by type
          </label>
          <select id="type-filter" className="select" value={type} onChange={(e) => setType(e.target.value as OpportunityType | 'all')}>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {t === 'all' ? 'All types' : `${t.charAt(0).toUpperCase()}${t.slice(1)}s`}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div id="opp-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {list.length === 0 ? (
          <p className="muted">Nothing here for this filter.</p>
        ) : (
          <ul className="opp-grid stagger">
            {list.map((r) => {
              const isSaved = saved.has(r.opp.id);
              return (
                <li key={r.opp.id}>
                  <article className="card opp" aria-labelledby={`o-${r.opp.id}`}>
                    <div className="opp__top">
                      <span className="chip">{r.opp.type}</span>
                      <span className={`chip mono${r.urgency === 'closing-soon' ? ' chip--ember' : ''}`}>{daysLeftLabel(r)}</span>
                    </div>
                    <h2 id={`o-${r.opp.id}`}>{r.opp.title}</h2>
                    <p className="faint">
                      {r.opp.org}
                      {r.dueDate && ` · ${r.oneOff ? 'closes' : 'next'} ${formatShort(r.dueDate)}`}
                      {r.opp.recurring && ` · ${r.opp.recurring}`}
                    </p>
                    <div className="fit">
                      {r.opp.eligibility.skills.length === 0 ? (
                        <span className="faint">Open to every skill level</span>
                      ) : (
                        <>
                          <span className="faint">Needs</span>
                          <ul className="fit__chips" aria-label="Skills this asks for">
                            {r.opp.eligibility.skills.map((s) => {
                              const missing = r.missing.includes(s);
                              return (
                                <li key={s} className={`chip${missing ? ' chip--ember' : ' chip--bone'}`}>
                                  {missing ? (
                                    <XCircle size={13} aria-hidden="true" />
                                  ) : (
                                    <Check size={13} weight="bold" aria-hidden="true" />
                                  )}
                                  {skillName(catalog, s)}
                                  <span className="visually-hidden">{missing ? ' (not started)' : ' (you have it)'}</span>
                                </li>
                              );
                            })}
                          </ul>
                        </>
                      )}
                    </div>
                    {r.missing.map((s) =>
                      hasQuiz(questions, s) ? (
                        <Link key={s} to={`/practice/${s}`} className="fit__prep">
                          <Target size={15} aria-hidden="true" /> Close the gap: take the {skillName(catalog, s)} quiz
                        </Link>
                      ) : (
                        <Link key={s} to="/skills" className="fit__prep">
                          <Target size={15} aria-hidden="true" /> Close the gap: start {skillName(catalog, s)}
                        </Link>
                      ),
                    )}
                    <p className="sample">Sample listing: check dates on the official site.</p>
                    <div className="opp__foot">
                      <a href={r.opp.url} target="_blank" rel="noopener noreferrer" className="link-btn pl-0">
                        Official site<span className="visually-hidden"> for {r.opp.title} (opens in a new tab)</span>
                      </a>
                      <button
                        type="button"
                        className={`btn btn--small${isSaved ? ' btn--primary' : ''}`}
                        aria-pressed={isSaved}
                        onClick={() => toggleSave(r.opp.id)}
                      >
                        {isSaved ? 'Saved' : 'Save'}
                        <span className="visually-hidden"> {r.opp.title}</span>
                      </button>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
