// The skill constellation (spec §10): the target role is a glowing ember core;
// each role skill orbits it, brighter the closer it is to the level needed; thin
// lines join prerequisites. A faint starfield sits behind, the scene leans gently
// toward the pointer, and a ring flashes when a skill levels up.
// Procedural geometry only, shared geometries, DPR ≤ 1.5, renders on demand,
// pauses offscreen or when the tab is hidden, and disposes everything on unmount.

import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { CNode, ConstellationModel } from './constellationModel';
import { LEVEL_LABELS } from '../core/lookup';
import {
  addCore,
  addLinks,
  addNodes,
  addOrbitRings,
  addStarfield,
  applyRatio,
  CORE_GLOW_SCALE,
  glowTexture,
  nodeLabel,
  type Disposable,
  type NodeHandle,
} from './scene';

interface Props {
  model: ConstellationModel;
  reducedMotion: boolean;
  levelUps: string[];
  starfield?: boolean;
}

const TWEEN_MS = 1400;
const AUTO_SPIN = 0.0014;

export default function Constellation({ model, reducedMotion, levelUps, starfield = false }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const handlesRef = useRef(new Map<string, NodeHandle>());
  const apiRef = useRef<{ render: () => void; project: (id: string) => { x: number; y: number } | null } | null>(null);
  const motionRef = useRef(reducedMotion);
  const focusRef = useRef<string | null>(null);
  const [tooltip, setTooltip] = useState<{ text: string; x: number; y: number } | null>(null);
  const [failed, setFailed] = useState(false);

  // Rebuild the scene only when the set of skills changes, not when levels change.
  const structureKey = useMemo(() => `${model.roleTitle}|${model.nodes.map((n) => n.id).join(',')}|${starfield}`, [model, starfield]);
  const modelRef = useRef(model);
  modelRef.current = model;
  motionRef.current = reducedMotion;

  if (failed) throw new Error('WebGL unavailable');

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const m = modelRef.current;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    const canvas = renderer.domElement;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', m.summary);
    wrap.prepend(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 3.4, 8.6);
    camera.lookAt(0, 0, 0);

    const world = new THREE.Group();
    world.rotation.x = 0.12;
    scene.add(world);

    const disposables: Disposable[] = [];
    const glowTex = glowTexture();
    disposables.push(glowTex);
    if (starfield) addStarfield(scene, disposables);
    const coreGlow = addCore(world, glowTex, disposables);
    addOrbitRings(world, m.nodes, disposables);
    const handles = addNodes(world, m.nodes, glowTex, disposables);
    handlesRef.current = handles;
    addLinks(world, m.links, handles, disposables);

    // ─── Render loop (on demand; paused when not visible) ───
    let raf = 0;
    let visible = true;
    let dirty = true;
    let dragging = false;
    const lean = { x: 0, y: 0, tx: 0, ty: 0 };

    const tick = (now: number) => {
      raf = 0;
      let animating = false;
      for (const h of handles.values()) {
        if (!h.tween) continue;
        const t = Math.min((now - h.tween.start) / TWEEN_MS, 1);
        const eased = 1 - Math.pow(1 - t, 3);
        applyRatio(h, h.tween.from + (h.tween.to - h.tween.from) * eased, focusRef.current === h.node.id);
        // Ring expands and fades over the same time, facing the camera.
        h.ring.quaternion.copy(camera.quaternion);
        h.ring.scale.setScalar(1 + t * 3.2);
        h.ringMat.opacity = (1 - t) * 0.9;
        if (t >= 1) {
          h.tween = null;
          h.ringMat.opacity = 0;
        } else animating = true;
        dirty = true;
      }
      if (!motionRef.current) {
        if (!dragging) {
          world.rotation.y += AUTO_SPIN;
          animating = true;
        }
        // Ease toward the pointer lean.
        lean.x += (lean.tx - lean.x) * 0.06;
        lean.y += (lean.ty - lean.y) * 0.06;
        scene.rotation.x = lean.y * 0.12;
        scene.rotation.y = lean.x * 0.18;
        if (Math.abs(lean.tx - lean.x) > 0.001 || Math.abs(lean.ty - lean.y) > 0.001) animating = true;
        coreGlow.scale.setScalar(CORE_GLOW_SCALE + Math.sin(now / 900) * 0.18);
        dirty = true;
      }
      if (dirty) {
        renderer.render(scene, camera);
        dirty = false;
      }
      if (animating && visible) raf = requestAnimationFrame(tick);
    };
    const requestRender = () => {
      dirty = true;
      if (!raf && visible) raf = requestAnimationFrame(tick);
    };

    const resize = () => {
      const w = wrap.clientWidth || 1;
      const h = wrap.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.position.z = w / h < 1 ? 11 : 8.6;
      camera.updateProjectionMatrix();
      requestRender();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    const io = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting && document.visibilityState === 'visible';
      if (visible) requestRender();
    });
    io.observe(wrap);
    const onVisibility = () => {
      visible = document.visibilityState === 'visible';
      if (visible) requestRender();
    };
    document.addEventListener('visibilitychange', onVisibility);

    // ─── Pointer: drag to orbit, hover for tooltips, lean toward the cursor ───
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let last = { x: 0, y: 0 };
    const pickables = [...handles.values()].flatMap((h) => [h.solid, h.wire]);

    const project = (id: string) => {
      const h = handles.get(id);
      if (!h) return null;
      const v = h.group.getWorldPosition(new THREE.Vector3()).project(camera);
      return { x: ((v.x + 1) / 2) * wrap.clientWidth, y: ((1 - v.y) / 2) * wrap.clientHeight };
    };

    const onDown = (e: PointerEvent) => {
      dragging = true;
      last = { x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      lean.tx = pointer.x;
      lean.ty = -pointer.y;
      if (dragging) {
        world.rotation.y += (e.clientX - last.x) * 0.008;
        world.rotation.x = Math.max(-0.4, Math.min(0.8, world.rotation.x + (e.clientY - last.y) * 0.005));
        last = { x: e.clientX, y: e.clientY };
        setTooltip(null);
        requestRender();
        return;
      }
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(pickables, false)[0];
      const id = hit?.object.userData.id as string | undefined;
      const h = id ? handles.get(id) : undefined;
      if (h) {
        const p = project(h.node.id);
        if (p) setTooltip({ text: nodeLabel(modelRef.current.nodes.find((n) => n.id === h.node.id) ?? h.node), ...p });
      } else setTooltip(null);
      requestRender();
    };
    const onUp = (e: PointerEvent) => {
      dragging = false;
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
      requestRender();
    };
    const onLeave = () => {
      setTooltip(null);
      lean.tx = 0;
      lean.ty = 0;
      requestRender();
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('pointerleave', onLeave);

    apiRef.current = { render: requestRender, project };
    requestRender();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('pointerleave', onLeave);
      for (const d of disposables) d.dispose();
      renderer.dispose();
      canvas.remove();
      handlesRef.current = new Map();
      apiRef.current = null;
    };
  }, [structureKey, starfield]);

  // Level changes: tween nodes that brightened (the check-in "aha"), snap the rest.
  useEffect(() => {
    const now = performance.now();
    for (const node of model.nodes) {
      const h = handlesRef.current.get(node.id);
      if (!h) continue;
      h.node = node;
      if (Math.abs(node.ratio - h.ratio) < 0.001) continue;
      if (node.ratio > h.ratio && !reducedMotion) h.tween = { from: h.ratio, to: node.ratio, start: now };
      else applyRatio(h, node.ratio, focusRef.current === node.id);
    }
    const canvas = wrapRef.current?.querySelector('canvas');
    canvas?.setAttribute('aria-label', model.summary);
    apiRef.current?.render();
  }, [model, reducedMotion, levelUps]);

  // Reduced-motion changes restart or stop the spin.
  useEffect(() => {
    apiRef.current?.render();
  }, [reducedMotion]);

  const focusNode = (n: CNode | null) => {
    const prev = focusRef.current;
    focusRef.current = n?.id ?? null;
    for (const id of [prev, n?.id]) {
      const h = id ? handlesRef.current.get(id) : undefined;
      if (h && !h.tween) applyRatio(h, h.ratio, focusRef.current === id);
    }
    apiRef.current?.render();
    if (n) {
      const p = apiRef.current?.project(n.id);
      setTooltip(p ? { text: nodeLabel(n), ...p } : null);
    } else setTooltip(null);
  };

  return (
    <div ref={wrapRef} className="stage">
      {tooltip && (
        <div className="stage__tooltip" style={{ left: tooltip.x, top: tooltip.y }} aria-hidden="true">
          {tooltip.text}
        </div>
      )}
      <div className="stage__nodes">
        {model.nodes.map((n) => (
          <button
            key={n.id}
            type="button"
            onFocus={() => focusNode(n)}
            onBlur={() => focusNode(null)}
            aria-label={`${n.name}: ${LEVEL_LABELS[n.level]}, needs ${LEVEL_LABELS[n.need]}`}
          >
            {n.name}
          </button>
        ))}
      </div>
    </div>
  );
}
