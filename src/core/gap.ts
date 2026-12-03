// §7.2 Skill gap and learning order.

import type { Level, Profile, Role, Skill } from './types';
import { levelOf } from './lookup';

export interface GapItem {
  skillId: string;
  current: Level;
  need: Level;
  gap: number;
  hours: number;
  /** Every prerequisite is at level ≥ 2 (comfortable). */
  ready: boolean;
  /** Prerequisites still below level 2. */
  blockedBy: string[];
}

const READY_LEVEL = 2;

function blockers(profile: Profile, skill: Skill | undefined): string[] {
  if (!skill) return [];
  return skill.prereqs.filter((p) => levelOf(profile, p) < READY_LEVEL);
}

/** Skills the role needs that the student is below: ready ones first, then biggest gap, then quickest. `ready` is false while a prerequisite is below Comfortable. */
export function skillGap(profile: Profile, role: Role, skills: Skill[]): GapItem[] {
  const byId = new Map(skills.map((s) => [s.id, s]));
  const items: GapItem[] = [];
  for (const { id, need } of role.skills) {
    const current = levelOf(profile, id);
    const gap = need - current;
    if (gap <= 0) continue;
    const skill = byId.get(id);
    const blockedBy = blockers(profile, skill);
    items.push({
      skillId: id,
      current,
      need,
      gap,
      hours: gap * (skill?.hoursPerLevel ?? 5),
      ready: blockedBy.length === 0,
      blockedBy,
    });
  }
  // Ready first; then larger gap first; then fewer hours first (a quick win).
  return items.sort((a, b) => {
    if (a.ready !== b.ready) return a.ready ? -1 : 1;
    if (a.gap !== b.gap) return b.gap - a.gap;
    return a.hours - b.hours;
  });
}
