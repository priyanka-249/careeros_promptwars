// Scene builders for the skill constellation. Each adds its objects to a parent and registers
// everything it allocates in `disposables`, so the component can free it all on unmount.
// None of this needs a WebGL context, so it is unit-tested directly.

import * as THREE from 'three';
import type { CNode, ConstellationModel } from './constellationModel';
import { LEVEL_LABELS } from '../core/lookup';

/** Anything three.js asks us to dispose of. */
export type Disposable = { dispose: () => void };

/** The live objects for one skill node, kept so levels can change without a rebuild. */
export interface NodeHandle {
  node: CNode;
  group: THREE.Group;
  solid: THREE.Mesh;
  solidMat: THREE.MeshBasicMaterial;
  wire: THREE.Mesh;
  glowMat: THREE.SpriteMaterial;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  ratio: number;
  tween: { from: number; to: number; start: number } | null;
}

export const DIM = new THREE.Color('#4a4640');
export const BRIGHT = new THREE.Color('#f3ead9');
export const EMBER = '#ff7438';
export const CORE_GLOW_SCALE = 3.6;
const STARS = 420;
const RING_SEGMENTS = 128;

/** Tooltip text for a node, e.g. "SQL: Basic (needs Comfortable)". */
export function nodeLabel(n: CNode): string {
  return `${n.name}: ${LEVEL_LABELS[n.level]} (needs ${LEVEL_LABELS[n.need]})`;
}

/** A soft white radial gradient used for every glow sprite. */
export function glowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.2, 'rgba(255,255,255,0.6)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  return new THREE.CanvasTexture(canvas);
}

/** Sets a node's brightness: 0 is an unlit wireframe, 1 is a full bright star. Focus enlarges it. */
export function applyRatio(h: NodeHandle, r: number, focused: boolean): void {
  h.ratio = r;
  h.solidMat.color.copy(DIM).lerp(BRIGHT, r);
  h.solidMat.opacity = r <= 0.001 ? 0 : 0.4 + 0.6 * r;
  h.wire.visible = r <= 0.001;
  h.glowMat.opacity = r * r * 0.55 + (focused ? 0.45 : 0);
  h.group.scale.setScalar((0.8 + 0.5 * r) * (focused ? 1.5 : 1));
}

/** A faint background of stars on a far shell, in deterministic positions. */
export function addStarfield(scene: THREE.Object3D, disposables: Disposable[]): void {
  const pos = new Float32Array(STARS * 3);
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < STARS; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    const rad = 9 + rand() * 9;
    pos.set([rad * Math.sin(phi) * Math.cos(theta), rad * Math.cos(phi) * 0.6, rad * Math.sin(phi) * Math.sin(theta)], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: '#efe7da', size: 0.045, transparent: true, opacity: 0.55, depthWrite: false });
  scene.add(new THREE.Points(geo, mat));
  disposables.push(geo, mat);
}

function glowSprite(
  map: THREE.Texture,
  color: string,
  opacity: number,
  scale: number,
): { sprite: THREE.Sprite; mat: THREE.SpriteMaterial } {
  const mat = new THREE.SpriteMaterial({ map, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.setScalar(scale);
  return { sprite, mat };
}

/** The target role: an ember core with a hot centre and a wide halo. Returns the pulsing glow. */
export function addCore(world: THREE.Object3D, glowTex: THREE.Texture, disposables: Disposable[]): THREE.Sprite {
  const geo = new THREE.SphereGeometry(0.52, 40, 20);
  const mat = new THREE.MeshBasicMaterial({ color: '#ffb48a' });
  const glow = glowSprite(glowTex, EMBER, 1, CORE_GLOW_SCALE);
  const halo = glowSprite(glowTex, EMBER, 0.22, 9);
  world.add(halo.sprite, glow.sprite, new THREE.Mesh(geo, mat));
  disposables.push(geo, mat, glow.mat, halo.mat);
  return glow.sprite;
}

/** One dashed orbit ring per distinct node radius, like a star chart. */
export function addOrbitRings(world: THREE.Object3D, nodes: readonly CNode[], disposables: Disposable[]): void {
  const mat = new THREE.LineDashedMaterial({ color: '#efe7da', transparent: true, opacity: 0.14, dashSize: 0.08, gapSize: 0.1 });
  disposables.push(mat);
  for (const r of new Set(nodes.map((n) => Math.hypot(n.x, n.z)))) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= RING_SEGMENTS; i++) {
      const a = (i / RING_SEGMENTS) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    disposables.push(geo);
    const line = new THREE.Line(geo, mat);
    line.computeLineDistances();
    world.add(line);
  }
}

/** Skill nodes with shared geometry and per-node materials, so each can brighten on its own. */
export function addNodes(
  world: THREE.Object3D,
  nodes: readonly CNode[],
  glowTex: THREE.Texture,
  disposables: Disposable[],
): Map<string, NodeHandle> {
  const nodeGeo = new THREE.SphereGeometry(0.16, 20, 12);
  const ringGeo = new THREE.RingGeometry(0.28, 0.31, 40);
  const wireMat = new THREE.MeshBasicMaterial({ color: '#efe7da', wireframe: true, transparent: true, opacity: 0.35 });
  disposables.push(nodeGeo, ringGeo, wireMat);
  const handles = new Map<string, NodeHandle>();
  for (const node of nodes) {
    const group = new THREE.Group();
    group.position.set(node.x, (node.ring - 1) * 0.12, node.z);
    const solidMat = new THREE.MeshBasicMaterial({ color: DIM.clone(), transparent: true });
    const solid = new THREE.Mesh(nodeGeo, solidMat);
    solid.userData.id = node.id;
    const wire = new THREE.Mesh(nodeGeo, wireMat);
    wire.userData.id = node.id;
    const glow = glowSprite(glowTex, '#ffd9b8', 1, 0.95);
    // The level-up ring: invisible until a skill brightens.
    const ringMat = new THREE.MeshBasicMaterial({ color: EMBER, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    group.add(glow.sprite, solid, wire, ring);
    world.add(group);
    disposables.push(solidMat, glow.mat, ringMat);
    const h: NodeHandle = { node, group, solid, solidMat, wire, glowMat: glow.mat, ring, ringMat, ratio: node.ratio, tween: null };
    applyRatio(h, node.ratio, false);
    handles.set(node.id, h);
  }
  return handles;
}

/** Thin ember lines joining each skill to its prerequisites. */
export function addLinks(
  world: THREE.Object3D,
  links: ConstellationModel['links'],
  handles: Map<string, NodeHandle>,
  disposables: Disposable[],
): void {
  const pts: number[] = [];
  for (const [a, b] of links) {
    const p = handles.get(a)?.group.position;
    const q = handles.get(b)?.group.position;
    if (p && q) pts.push(p.x, p.y, p.z, q.x, q.y, q.z);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const mat = new THREE.LineBasicMaterial({ color: EMBER, transparent: true, opacity: 0.3 });
  world.add(new THREE.LineSegments(geo, mat));
  disposables.push(geo, mat);
}
