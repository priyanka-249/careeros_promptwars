import type { Catalog, Level, Profile, Project, Role, Skill } from './types';

export function findRole(catalog: Catalog, id: string | null): Role | undefined {
  return id ? catalog.roles.find((r) => r.id === id) : undefined;
}

export function findSkill(catalog: Catalog, id: string): Skill | undefined {
  return catalog.skills.find((s) => s.id === id);
}

export function findProject(catalog: Catalog, id: string | null): Project | undefined {
  return id ? catalog.projects.find((p) => p.id === id) : undefined;
}

export function levelOf(profile: Profile, skillId: string): Level {
  return profile.skills[skillId] ?? 0;
}

export function skillName(catalog: Catalog, id: string): string {
  return findSkill(catalog, id)?.name ?? id;
}

export const LEVEL_LABELS: Record<Level, string> = { 0: 'None', 1: 'Basics', 2: 'Comfortable', 3: 'Strong' };
