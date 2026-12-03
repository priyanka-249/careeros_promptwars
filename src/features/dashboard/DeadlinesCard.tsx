import { Link } from 'react-router';
import type { RankedOpp } from '../../core/opportunities';
import { ArrowUpRight } from '../../ui/icons';

/** "Closing soon": the next few one-off deadlines the student hasn't applied to yet. */
export function DeadlinesCard({ deadlines, className }: { deadlines: readonly RankedOpp[]; className?: string }) {
  return (
    <section className={`card ${className ?? ''}`} aria-labelledby="soon-title">
      <div className="card__head">
        <h2 id="soon-title" className="card-title">
          Closing soon
        </h2>
        <Link to="/opportunities" className="link-btn">
          All <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </div>
      {deadlines.length === 0 ? (
        <p className="muted">No fixed deadlines coming up for you right now.</p>
      ) : (
        <ul className="deadlines">
          {deadlines.map((r) => (
            <li key={r.opp.id} className="deadline">
              <span className={`countdown${r.urgency === 'closing-soon' ? ' countdown--soon' : ''}`}>
                {r.daysLeft}
                <small>day{r.daysLeft === 1 ? '' : 's'}</small>
              </span>
              <span>
                <span className="deadline__title">{r.opp.title}</span>
                <br />
                <span className="faint">
                  {r.opp.org}, {r.status === 'eligible' ? 'you qualify' : 'a stretch'}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="sample" style={{ marginTop: 12 }}>
        Sample listings. Check dates on the official sites.
      </p>
    </section>
  );
}
