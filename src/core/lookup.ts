import type { Catalog, Level, Profile, Project, Role, Skill } from './types';

/** The role with this id, if any. */
export function findRole(catalog: Catalog, id: string | null): Role | undefined {
  return id ? catalog.roles.find((r) => r.id === id) : undefined;
}

/** The skill with this id, if any. */
export function findSkill(catalog: Catalog, id: string): Skill | undefined {
  return catalog.skills.find((s) => s.id === id);
}

/** The project with this id, if any. */
export function findProject(catalog: Catalog, id: string | null): Project | undefined {
  return id ? catalog.projects.find((p) => p.id === id) : undefined;
}

/** The student's level in a skill; unrated skills are 0 (None). */
export function levelOf(profile: Profile, skillId: string): Level {
  return profile.skills[skillId] ?? 0;
}

/** A skill's display name, falling back to its id. */
export function skillName(catalog: Catalog, id: string): string {
  return findSkill(catalog, id)?.name ?? id;
}

export const LEVEL_LABELS: Record<Level, string> = { 0: 'None', 1: 'Basics', 2: 'Comfortable', 3: 'Strong' };
