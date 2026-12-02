import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useApp } from '../../state/AppContext';
import { catalog } from '../../data';
import { skillName } from '../../core/lookup';
import { scoreRoles, type RankedRole } from '../../core/scoring';
import { buildWeek, pickProject } from '../../core/planner';
import { acceptWeek } from '../../core/checkin';
import { explainRequest, profileSummary } from '../../core/explain';
import { AiBlock, useExplanation } from '../../ui/AiText';
import { ArrowRight, Check, ScoreRing } from '../../ui/icons';
import type { Profile } from '../../core/types';

function RoleCard({ ranked, profile, top, onChoose, current }: { ranked: RankedRole; profile: Profile; top: boolean; onChoose: () => void; current: boolean }) {
  const req = useMemo(
    () => explainRequest('role', profileSummary(profile, ranked.role), { id: ranked.role.id, title: ranked.role.title }, ranked.reasons),
    [profile, ranked],
  );
  const { result, loading, load } = useExplanation(req);
  const [open, setOpen] = useState(false);
  const headingId = `role-${ranked.role.id}`;

  return (
    <article className={`card match-card tilt${top ? ' match-card--top' : ''}`} aria-labelledby={headingId}>
      <div className="match-card__top">
        <ScoreRing score={ranked.score} size={top ? 104 : 80} />
        <div>
          <div className="btn-row" style={{ gap: 6 }}>
            {top && <span className="chip chip--ember">Best match</span>}
            {current && <span className="chip chip--bone">Your current path</span>}
          </div>
          <h2 id={headingId} style={{ marginTop: 8 }}>
            {ranked.role.title}
          </h2>
        </div>
      </div>
      <p className="muted">{ranked.role.blurb}</p>
      <ul className="reasons" aria-label={`Why ${ranked.role.title} fits`}>
        {ranked.reasons.map((r) => (
          <li key={r}>
            <Check size={16} weight="bold" aria-hidden="true" />
            {r}
          </li>
        ))}
      </ul>
      {top && (
        <div>
          <h3 style={{ marginBottom: 10 }}>What you would learn</h3>
          <ul className="btn-row" style={{ listStyle: 'none', padding: 0, margin: 0, gap: 6 }}>
            {ranked.role.skills.map((s) => {
              const have = (profile.skills[s.id] ?? 0) >= s.need;
              return (
                <li key={s.id} className={`chip${have ? ' chip--bone' : ''}`}>
                  {skillName(catalog, s.id)}
                  {have && <span className="visually-hidden"> (already there)</span>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {open && <AiBlock result={result} loading={loading} />}
      <div className="btn-row">
        <button
          type="button"
          className="btn btn--ghost btn--small"
          aria-expanded={open}
          onClick={() => {
            setOpen(!open);
            if (!open) void load();
          }}
        >
          Why this?
        </button>
        <button type="button" className={`btn ${top ? 'btn--primary' : ''}`} onClick={onChoose}>
          Choose this path {top && <ArrowRight className="nudge" size={18} weight="bold" aria-hidden="true" />}
        </button>
      </div>
    </article>
  );
}

export default function Match() {
  const { state, update, today } = useApp();
  const navigate = useNavigate();
  const profile = state.profile!;
  const ranked = useMemo(() => scoreRoles(profile, catalog.roles), [profile]);

  function choose(roleId: string) {
    update((s) => {
      if (!s.profile) return s;
      const role = catalog.roles.find((r) => r.id === roleId)!;
      // Changing goal replaces the open week; checked-in history (and the streak) stays.
      const last = s.weeks[s.weeks.length - 1];
      const weeks = last && !last.checkedIn ? s.weeks.slice(0, -1) : s.weeks;
      const sameRole = s.targetRoleId === roleId;
      const next = {
        ...s,
        weeks,
        targetRoleId: roleId,
        activeProjectId: sameRole ? s.activeProjectId : pickProject(s.profile, role, catalog, s.finishedProjects),
        nextMilestone: sameRole ? s.nextMilestone : 0,
      };
      const { week, changes } = buildWeek(next, catalog, today);
      const switched = !!s.targetRoleId && !sameRole;
      const note = switched ? [`New goal: ${role.title}. Your plan now builds toward it.`, ...changes.slice(1)] : changes;
      return acceptWeek(next, { ...week, changes: note });
    });
    navigate('/home');
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>{profile.name}, here's where you could go.</h1>
          <p>Scored on your interests (45%), head start (20%), branch fit (20%) and values (15%).</p>
        </div>
      </div>
      <div className="match-grid stagger">
        {ranked.map((r, i) => (
          <RoleCard key={r.role.id} ranked={r} profile={profile} top={i === 0} current={state.targetRoleId === r.role.id} onChoose={() => choose(r.role.id)} />
        ))}
      </div>
    </div>
  );
}
