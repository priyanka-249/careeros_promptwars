// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  addCore,
  addLinks,
  addNodes,
  addOrbitRings,
  addStarfield,
  applyRatio,
  glowTexture,
  nodeLabel,
  type Disposable,
} from '../../src/three/scene';
import type { CNode } from '../../src/three/constellationModel';

const node = (id: string, ratio: number, x: number, z: number): CNode => ({
  id,
  name: id.toUpperCase(),
  level: 1,
  need: 2,
  ratio,
  x,
  z,
  ring: 1,
});
const nodes = [node('html', 1, 2, 0), node('css', 0, 0, 2), node('js', 0.5, 3, 0)];

// jsdom has no 2D canvas; glowTexture must cope with a null context.
beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
});

describe('constellation scene builders', () => {
  it('labels a node with its level and the level needed', () => {
    expect(nodeLabel(nodes[0]!)).toBe('HTML: Basics (needs Comfortable)');
  });

  it('builds every part and registers each allocation for disposal', () => {
    const world = new THREE.Group();
    const disposables: Disposable[] = [];
    const tex = glowTexture();
    addStarfield(world, disposables);
    const glow = addCore(world, tex, disposables);
    addOrbitRings(world, nodes, disposables);
    const handles = addNodes(world, nodes, tex, disposables);
    addLinks(
      world,
      [
        ['html', 'css'],
        ['html', 'missing'],
      ],
      handles,
      disposables,
    );

    expect(glow).toBeInstanceOf(THREE.Sprite);
    expect(handles.size).toBe(3);
    // Two distinct radii (2 and 3), so two rings.
    expect(world.children.filter((c) => c instanceof THREE.Line && !(c instanceof THREE.LineSegments))).toHaveLength(2);
    const links = world.children.find((c) => c instanceof THREE.LineSegments) as THREE.LineSegments;
    // Only the link with both ends present is drawn: 2 points × 3 coordinates.
    expect(links.geometry.getAttribute('position').count).toBe(2);
    expect(disposables.every((d) => typeof d.dispose === 'function')).toBe(true);
    expect(() => disposables.forEach((d) => d.dispose())).not.toThrow();
  });

  it('shows an unlit node as a wireframe and a lit node as a solid star', () => {
    const handles = addNodes(new THREE.Group(), nodes, glowTexture(), []);
    const dark = handles.get('css')!;
    const bright = handles.get('html')!;
    expect(dark.wire.visible).toBe(true);
    expect(dark.solidMat.opacity).toBe(0);
    expect(bright.wire.visible).toBe(false);
    expect(bright.solidMat.opacity).toBeCloseTo(1);
  });

  it('applyRatio brightens and enlarges a focused node', () => {
    const h = addNodes(new THREE.Group(), nodes, glowTexture(), []).get('js')!;
    applyRatio(h, 0.5, false);
    const plain = h.group.scale.x;
    applyRatio(h, 0.5, true);
    expect(h.group.scale.x).toBeCloseTo(plain * 1.5);
    expect(h.glowMat.opacity).toBeGreaterThan(0.45);
    expect(h.ratio).toBe(0.5);
  });
});
