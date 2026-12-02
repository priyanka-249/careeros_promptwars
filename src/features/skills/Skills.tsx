import { useMemo } from 'react';
import { useApp } from '../../state/AppContext';
import { catalog } from '../../data';
import { findRole, findSkill, LEVEL_LABELS, skillName } from '../../core/lookup';
import { skillGap } from '../../core/gap';
import type { Level } from '../../core/types';

type Group = 'done' | 'learning' | 'next' | 'locked';

const GROUPS: { id: Group; title: string; hint: string; chip: string }[] = [
  { id: 'learning', title: 'Learning this week', hint: 'In this week’s plan.', chip: 'chip--ember' },
  { id: 'next', title: 'Next up', hint: 'Ready: every prerequisite is at Comfortable or above.', chip: 'chip--bone' },
  { id: 'locked', title: 'Locked', hint: 'Get the prerequisites to Comfortable first.', chip: '' },
  { id: 'done', title: 'Done', hint: 'At the level your target role needs.', chip: 'chip--bone' },
];

/** The skill map as a list: also the text equivalent of the 3D constellation. */
export default function Skills() {
  const { state } = useApp();
  const profile = state.profile!;
  const role = findRole(catalog, state.targetRoleId)!;
  const week = state.weeks[state.weeks.length - 1];

  const items = useMemo(() => {
    const gap = skillGap(profile, role, catalog.skills);
    const learning = new Set(week?.tasks.filter((t) => t.kind === 'learn').map((t) => t.refId));
    return role.skills.map((s) => {
      const g = gap.find((x) => x.skillId === s.id);
      const group: Group = !g ? 'done' : learning.has(s.id) ? 'learning' : g.ready ? 'next' : 'locked';
      return { id: s.id, need: s.need, level: (profile.skills[s.id] ?? 0) as Level, group, blockedBy: g?.blockedBy ?? [], hours: g?.hours ?? 0 };
    });
  }, [profile, role, week]);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Skills for {role.title}</h1>
          <p>
            {items.filter((i) => i.level > 0).length} of {items.length} started · {items.filter((i) => i.group === 'done').length} at the level needed.
            All resources are free.
          </p>
        </div>
      </div>
      <div className="skill-groups stagger">
        {GROUPS.map((group) => {
          const list = items.filter((i) => i.group === group.id);
          if (list.length === 0) return null;
          return (
            <section key={group.id} className="skill-group" aria-labelledby={`g-${group.id}`}>
              <h2 id={`g-${group.id}`}>
                {group.title} <span className={`chip ${group.chip}`}>{list.length}</span>
              </h2>
              <p className="faint" style={{ marginBottom: 12 }}>
                {group.hint}
              </p>
              <ul className="skill-list">
                {list.map((i) => {
                  const skill = findSkill(catalog, i.id);
                  return (
                    <li key={i.id} className="card skill-item">
                      <div className="skill-item__head">
                        <h3>{skill?.name ?? i.id}</h3>
                        <span className="chip">
                          {LEVEL_LABELS[i.level]} → {LEVEL_LABELS[i.need]}
                        </span>
                      </div>
                      {i.group === 'locked' && <p className="faint">Needs {i.blockedBy.map((p) => skillName(catalog, p)).join(' and ')} at Comfortable.</p>}
                      {i.hours > 0 && <p className="faint">About {i.hours} hours to close the gap.</p>}
                      <ul className="resources" aria-label={`Free resources for ${skill?.name ?? i.id}`}>
                        {skill?.resources.map((r) => (
                          <li key={r.url + r.title}>
                            <a href={r.url} target="_blank" rel="noopener noreferrer">
                              {r.title}
                              <span className="visually-hidden"> (opens in a new tab)</span>
                            </a>
                          </li>
                        ))}
                      </ul>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
