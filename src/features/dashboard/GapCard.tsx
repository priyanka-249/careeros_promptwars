import { Link } from 'react-router';
import { catalog } from '../../data';
import { LEVEL_LABELS, skillName } from '../../core/lookup';
import type { Profile, Role } from '../../core/types';
import { ArrowUpRight } from '../../ui/icons';

/** CSS class for pip `i` of a skill at `level` that the role needs at `need`. */
export function pipClass(i: number, level: number, need: number, justUp: boolean): string {
  const base = i < level ? (level >= need ? 'pip pip--done' : 'pip pip--have') : 'pip';
  return justUp && i === level - 1 ? `${base} pip--up` : base;
}

interface GapCardProps {
  role: Role;
  profile: Profile;
  levelUps: readonly string[];
  className?: string;
}

/** Each skill the target role needs, as filled pips against the level required. */
export function GapCard({ role, profile, levelUps, className }: GapCardProps) {
  return (
    <section className={`card ${className ?? ''}`} aria-labelledby="gap-title">
      <div className="card__head">
        <h2 id="gap-title" className="card-title">
          Where you are vs. where {role.title} needs you
        </h2>
        <Link to="/skills" className="link-btn">
          Skill map <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </div>
      <ul className="pips-list">
        {role.skills.map((s) => {
          const level = profile.skills[s.id] ?? 0;
          const name = skillName(catalog, s.id);
          const justUp = levelUps.includes(s.id);
          return (
            <li key={s.id} className="pip-row">
              <span>{name}</span>
              <span className="pips" role="img" aria-label={`${name}: ${LEVEL_LABELS[level]}, needs ${LEVEL_LABELS[s.need]}`}>
                {Array.from({ length: s.need }, (_, i) => (
                  <span key={i} className={pipClass(i, level, s.need, justUp)} />
                ))}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
