// Pure layout for the skill constellation, shared by the 3D scene, the SVG
// placeholder and the accessible summary.

import type { Catalog, Level, Profile, Role } from '../core/types';
import { levelOf, skillName } from '../core/lookup';

export interface CNode {
  id: string;
  name: string;
  level: Level;
  need: Level;
  /** 0 = not started, 1 = at the level the role needs. */
  ratio: number;
  ring: number;
  /** Position on the orbit plane (x, z), in scene units. */
  x: number;
  z: number;
}

export interface ConstellationModel {
  roleTitle: string;
  nodes: CNode[];
  links: [string, string][];
  summary: string;
}

const RING_RADII = [1.7, 2.5, 3.3];
const MAX_NODES = 40;

function depth(id: string, catalog: Catalog, seen = new Set<string>()): number {
  if (seen.has(id)) return 0;
  seen.add(id);
  const skill = catalog.skills.find((s) => s.id === id);
  if (!skill || skill.prereqs.length === 0) return 0;
  return 1 + Math.max(...skill.prereqs.map((p) => depth(p, catalog, seen)));
}

export function constellationModel(role: Role, profile: Profile, catalog: Catalog): ConstellationModel {
  const skills = role.skills.slice(0, MAX_NODES);
  const rings = new Map<number, string[]>();
  for (const s of skills) {
    const ring = Math.min(depth(s.id, catalog), RING_RADII.length - 1);
    rings.set(ring, [...(rings.get(ring) ?? []), s.id]);
  }

  const nodes: CNode[] = [];
  for (const [ring, ids] of rings) {
    const radius = RING_RADII[ring] ?? 3.3;
    ids.forEach((id, i) => {
      const angle = (i / ids.length) * Math.PI * 2 + ring * 0.7;
      const need = skills.find((s) => s.id === id)?.need ?? 1;
      const level = levelOf(profile, id);
      nodes.push({
        id,
        name: skillName(catalog, id),
        level,
        need,
        ratio: need === 0 ? 1 : Math.min(level / need, 1),
        ring,
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius,
      });
    });
  }

  const ids = new Set(nodes.map((n) => n.id));
  const links: [string, string][] = [];
  for (const n of nodes) {
    const skill = catalog.skills.find((s) => s.id === n.id);
    for (const p of skill?.prereqs ?? []) if (ids.has(p)) links.push([p, n.id]);
  }

  const started = nodes.filter((n) => n.level > 0);
  const notStarted = nodes.filter((n) => n.level === 0).map((n) => n.name);
  const done = nodes.filter((n) => n.ratio >= 1).length;
  const tail = notStarted.length
    ? ` ${notStarted.slice(0, 3).join(', ')}${notStarted.length > 3 ? ' and others' : ''} not yet started.`
    : ' Every skill is started.';
  const summary = `Skill constellation for ${role.title}: ${started.length} of ${nodes.length} skills started, ${done} at the level needed.${tail}`;

  return { roleTitle: role.title, nodes, links, summary };
}
