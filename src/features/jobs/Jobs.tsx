import { useMemo } from 'react';
import { Link } from 'react-router';
import { useApp } from '../../state/AppContext';
import { catalog, questions } from '../../data';
import { buildPortfolio } from '../../core/portfolio';
import { selectionPlan } from '../../core/jobs';
import { daysLeftLabel } from '../../core/opportunities';
import { skillName } from '../../core/lookup';
import { CheckCircle, XCircle } from '../../ui/icons';

const STAGES = [
  {
    title: 'Resume screen',
    help: 'A shipped project and proven skills, written as clear bullets.',
    to: '/portfolio',
    link: 'Your resume bullets',
  },
  {
    title: 'Online test',
    help: 'Short coding or MCQ rounds on the core skills. Quizzes and the daily question train this.',
    to: '/practice',
    link: 'Practice',
  },
  {
    title: 'Technical interview',
    help: 'Explain your project and the choices you made, then answer skill questions.',
    to: '#interview',
    link: 'Interview answers below',
  },
  {
    title: 'HR round',
    help: 'Why this role, how you handle time and pressure. Your check-in history is the proof.',
    to: '#interview',
    link: 'Interview answers below',
  },
];

/** Block 7: internships and how to get selected, from the student's own evidence. */
export default function Jobs() {
  const { state, today } = useApp();
  const plan = useMemo(() => {
    const p = buildPortfolio(state, catalog, today);
    return p ? selectionPlan(state, catalog, questions, p, today) : null;
  }, [state, today]);
  if (!plan) return null;

  return (
    <div className="page jobs">
      <div className="page-head">
        <div>
          <p className="eyebrow">Internships and jobs</p>
          <h1>Get selected</h1>
          <p>
            {plan.doneCount} of {plan.checklist.length} things recruiters look for are in place. Each one links to where you can make
            progress.
          </p>
        </div>
      </div>

      <section className="card" aria-labelledby="ready-title">
        <h2 id="ready-title">Selection checklist</h2>
        <ul className="checklist">
          {plan.checklist.map((c) => (
            <li key={c.id} className={c.done ? 'is-done' : undefined}>
              <span className="checklist__mark">
                {c.done ? <CheckCircle size={22} weight="fill" aria-hidden="true" /> : <XCircle size={22} aria-hidden="true" />}
                <span className="visually-hidden">{c.done ? 'Done:' : 'Not yet:'}</span>
              </span>
              <span>
                <strong>{c.label}</strong>
                <br />
                <span className="faint">{c.detail}</span>
              </span>
              {!c.done && (
                <Link to={c.to} className="link-btn">
                  Work on it<span className="visually-hidden">: {c.label}</span>
                </Link>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="intern-title">
        <h2 id="intern-title">Internships for you</h2>
        {plan.internships.length === 0 ? (
          <p className="muted">
            No internship listings match your year and branch right now. Keep building: <Link to="/roadmap">your roadmap</Link> shows when
            you&apos;ll be ready.
          </p>
        ) : (
          <ul className="prep-list">
            {plan.internships.map((r) => (
              <li key={r.opp.id} className="card">
                <h3>{r.opp.title}</h3>
                <p className="faint">
                  {r.opp.org} · {daysLeftLabel(r)}
                </p>
                <p>
                  {r.status === 'eligible'
                    ? 'You meet every skill it asks for. Apply now.'
                    : `A stretch: start ${r.missing.map((id) => skillName(catalog, id)).join(' and ')} first.`}
                </p>
                <a href={r.opp.url} target="_blank" rel="noopener noreferrer">
                  Official site<span className="visually-hidden"> for {r.opp.title} (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        )}
        <p className="sample">Sample listings. Check dates on the official sites.</p>
      </section>

      <section className="card" aria-labelledby="stages-title">
        <h2 id="stages-title">How selection usually works</h2>
        <ol className="stages">
          {STAGES.map((s) => (
            <li key={s.title}>
              <strong>{s.title}.</strong> {s.help} {s.to.startsWith('#') ? <a href={s.to}>{s.link}</a> : <Link to={s.to}>{s.link}</Link>}
            </li>
          ))}
        </ol>
      </section>

      <section id="interview" aria-labelledby="interview-title" tabIndex={-1}>
        <h2 id="interview-title">Interview answers, from your own work</h2>
        <p className="muted">
          Outlines in the STAR shape: Situation, Task, Action, Result. Say them out loud in your own words; don&apos;t memorise.
        </p>
        <ul className="prep-list">
          {plan.interview.map((a) => (
            <li key={a.question} className="card">
              <h3>{a.question}</h3>
              <dl className="star">
                <dt>Situation</dt>
                <dd>{a.situation}</dd>
                <dt>Task</dt>
                <dd>{a.task}</dd>
                <dt>Action</dt>
                <dd>{a.action}</dd>
                <dt>Result</dt>
                <dd>{a.result}</dd>
              </dl>
            </li>
          ))}
        </ul>
      </section>

      {plan.practiceSkills.length > 0 && (
        <section className="card" aria-labelledby="tech-title">
          <h2 id="tech-title">Technical practice</h2>
          <p className="muted">Five quick questions per skill, the kind online tests ask.</p>
          <ul className="identity__bullets">
            {plan.practiceSkills.map((s) => (
              <li key={s.id}>
                <Link to={`/practice/${s.id}`}>{s.name} quiz</Link>
                {s.verified && <span className="faint"> · proven</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
