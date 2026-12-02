import { useMemo } from 'react';
import { Link } from 'react-router';
import { useApp } from '../../state/AppContext';
import { catalog, questions } from '../../data';
import { findRole, LEVEL_LABELS, levelOf, skillName } from '../../core/lookup';
import { dailyStreak, onCooldown, QUIZ_MAX_LEVEL, quizSkills } from '../../core/quiz';
import { formatShort } from '../../core/date';
import { ArrowRight, CheckCircle, Lightning, Trophy } from '../../ui/icons';
import type { Level } from '../../core/types';

function Pips({ level, max = 3 }: { level: Level; max?: number }) {
  return (
    <span className="pips" aria-hidden="true">
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={i < level ? 'pip pip--have' : 'pip'} />
      ))}
    </span>
  );
}

export default function Practice() {
  const { state, today } = useApp();
  const profile = state.profile!;
  const role = findRole(catalog, state.targetRoleId)!;

  const { mine, others } = useMemo(() => {
    const available = quizSkills(questions);
    const roleIds = role.skills.map((s) => s.id).filter((id) => available.has(id));
    return { mine: roleIds, others: [...available].filter((id) => !roleIds.includes(id)) };
  }, [role]);

  const passed = Object.keys(state.verified).length;
  const attempts = state.quizLog.length;
  const daily = dailyStreak(state, today);

  const card = (id: string) => {
    const level = levelOf(profile, id);
    const verifiedOn = state.verified[id];
    const best = state.quizLog.filter((a) => a.skillId === id).reduce((m, a) => Math.max(m, a.score), -1);
    const cooling = onCooldown(state, id, today);
    const status = verifiedOn
      ? `Verified ${formatShort(verifiedOn)}`
      : level >= QUIZ_MAX_LEVEL
        ? 'Pass to verify'
        : `Pass to reach ${LEVEL_LABELS[(level + 1) as Level]}`;
    return (
      <li key={id}>
        <article className="card practice-card tilt" aria-labelledby={`p-${id}`}>
          <div className="practice-card__top">
            <h3 id={`p-${id}`}>{skillName(catalog, id)}</h3>
            {verifiedOn && <CheckCircle size={22} weight="fill" className="practice-card__badge" aria-label="Verified" />}
          </div>
          <div className="practice-card__level">
            <Pips level={level} />
            <span className="faint">{LEVEL_LABELS[level]}</span>
          </div>
          <p className="muted practice-card__status">{status}</p>
          {best >= 0 && <p className="faint mono">Best {best}/5</p>}
          <Link to={`/practice/${id}`} className={`btn btn--small${!verifiedOn && !cooling ? ' btn--primary' : ''}`}>
            {best >= 0 ? 'Retake' : 'Take the quiz'}
            <span className="visually-hidden"> for {skillName(catalog, id)}</span>
            <ArrowRight className="nudge" size={16} weight="bold" aria-hidden="true" />
          </Link>
        </article>
      </li>
    );
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Don't just claim a skill. Prove it.</h1>
          <p>
            Five quick questions per skill. Score 4 or more to verify it: a pass can lift a skill to Comfortable, which unlocks what depends on it in
            your plan. Strong still comes from building.
          </p>
        </div>
      </div>

      <dl className="stat-row">
        <div className="stat">
          <dt>Skills verified</dt>
          <dd className="mono">
            <Trophy size={20} weight="fill" aria-hidden="true" /> {passed}
          </dd>
        </div>
        <div className="stat">
          <dt>Quizzes taken</dt>
          <dd className="mono">{attempts}</dd>
        </div>
        <div className="stat">
          <dt>Daily question streak</dt>
          <dd className="mono">
            <Lightning size={20} weight="fill" aria-hidden="true" /> {daily}
          </dd>
        </div>
      </dl>

      <section aria-labelledby="mine-title" style={{ marginTop: 32 }}>
        <h2 id="mine-title" className="section-title">
          For {role.title}
        </h2>
        {mine.length ? (
          <ul className="practice-grid stagger">{mine.map(card)}</ul>
        ) : (
          <p className="muted">No quizzes for this path yet. Try one below.</p>
        )}
      </section>

      {others.length > 0 && (
        <section aria-labelledby="others-title" style={{ marginTop: 40 }}>
          <h2 id="others-title" className="section-title">
            Other skills
          </h2>
          <ul className="practice-grid">{others.map(card)}</ul>
        </section>
      )}
    </div>
  );
}
