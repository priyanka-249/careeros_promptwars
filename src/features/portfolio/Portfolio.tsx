import { useMemo } from 'react';
import { useApp } from '../../state/AppContext';
import { catalog } from '../../data';
import { buildPortfolio } from '../../core/portfolio';
import { formatShort } from '../../core/date';
import { buildIdentity } from '../../core/identity';
import { CopyButton } from '../../ui/CopyButton';
import { Link } from 'react-router';

/**
 * A printable summary built only from recorded evidence. "Print or save as PDF"
 * uses the browser's own print dialog, so no PDF library is needed.
 */
export default function Portfolio() {
  const { state, today } = useApp();
  const p = useMemo(() => buildPortfolio(state, catalog, today), [state, today]);
  const id = useMemo(() => (p ? buildIdentity(p, catalog) : null), [p]);
  if (!p || !id) return null;
  const yearLabel = ['1st', '2nd', '3rd', '4th'][p.year - 1] ?? `Year ${p.year}`;

  return (
    <div className="page portfolio">
      <div className="page-head">
        <div>
          <h1>{p.name}</h1>
          <p>
            {yearLabel}-year {p.branch}
            {p.roleTitle && <> · working towards {p.roleTitle}</>}
          </p>
        </div>
        <button type="button" className="btn btn--primary no-print" onClick={() => window.print()}>
          Print or save as PDF
        </button>
      </div>

      <p className="muted portfolio__note">
        Everything here comes from what you did in CareerOS: quizzes passed, project steps finished and applications sent. Nothing is estimated.
      </p>

      <section className="card identity" aria-labelledby="pf-identity">
        <h2 id="pf-identity">Present yourself</h2>
        <p className="faint">Ready-made text for LinkedIn and your resume, written only from what you have done. Copy it, then make it your own.</p>
        <div className="identity__block">
          <h3>LinkedIn headline</h3>
          <p className="identity__text">{id.headline}</p>
          <CopyButton text={id.headline} label="LinkedIn headline" />
        </div>
        <div className="identity__block">
          <h3>About</h3>
          <p className="identity__text">{id.about}</p>
          <CopyButton text={id.about} label="About text" />
        </div>
        <div className="identity__block">
          <h3>Resume bullets</h3>
          {id.bullets.length ? (
            <>
              <ul className="identity__bullets">
                {id.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
              <CopyButton text={id.bullets.map((b) => `• ${b}`).join('\n')} label="resume bullets" />
            </>
          ) : (
            <p className="faint">Finish a project milestone or pass a quiz and your first bullet appears here.</p>
          )}
        </div>
        {id.gaps.length > 0 && (
          <div className="identity__block no-print">
            <h3>Make it stronger</h3>
            <ul className="identity__bullets">
              {id.gaps.map((g) => (
                <li key={g.text}>
                  <Link to={g.to}>{g.text}</Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <dl className="portfolio__stats">
        <div>
          <dt>Weeks checked in</dt>
          <dd className="mono">{p.weeksCheckedIn}</dd>
        </div>
        <div>
          <dt>Best streak</dt>
          <dd className="mono">{p.bestStreak} wk</dd>
        </div>
        <div>
          <dt>Tasks done</dt>
          <dd className="mono">{p.tasksDone}</dd>
        </div>
      </dl>

      <section className="card" aria-labelledby="pf-verified">
        <h2 id="pf-verified">Verified skills</h2>
        {p.verified.length ? (
          <ul className="portfolio__list">
            {p.verified.map((s) => (
              <li key={s.skillId}>
                <strong>{s.name}</strong> · {s.label}
                <span className="faint"> · quiz passed {formatShort(s.date)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="faint">No skills verified yet. Pass a skill quiz in Practice to add one.</p>
        )}
      </section>

      <section className="card" aria-labelledby="pf-projects">
        <h2 id="pf-projects">Projects</h2>
        {p.projects.length ? (
          <ul className="portfolio__list">
            {p.projects.map((pr) => (
              <li key={pr.id}>
                <strong>{pr.title}</strong>
                <span className="faint">
                  {' '}
                  · {pr.finished ? 'finished' : `${pr.done} of ${pr.total} milestones`}
                </span>
                <ul>
                  {pr.milestones.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        ) : (
          <p className="faint">No project milestones finished yet.</p>
        )}
      </section>

      <section className="card" aria-labelledby="pf-apps">
        <h2 id="pf-apps">Applications sent</h2>
        {p.applications.length ? (
          <ul className="portfolio__list">
            {p.applications.map((a) => (
              <li key={a.id}>
                <strong>{a.title}</strong> <span className="faint">· {a.org}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="faint">No applications marked done yet.</p>
        )}
      </section>

      {p.selfRated.length > 0 && (
        <section className="card" aria-labelledby="pf-self">
          <h2 id="pf-self">Other skills (self-rated)</h2>
          <p className="faint">Rated by {p.name}, not yet proven by a quiz.</p>
          <ul className="portfolio__list portfolio__list--inline">
            {p.selfRated.map((s) => (
              <li key={s.skillId}>
                {s.name} <span className="faint">({s.label})</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
