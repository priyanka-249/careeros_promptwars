import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import type { ConstellationModel } from './constellationModel';

// Three.js lives in its own chunk, loaded only after first paint.
const Constellation = lazy(() => import('./Constellation'));

/** Static SVG stand-in: shown while three.js loads, and if WebGL is unavailable. */
function ConstellationPlaceholder({ model }: { model: ConstellationModel }) {
  const W = 400;
  const H = 300;
  const s = 52;
  const tilt = 0.42;
  const pos = new Map(model.nodes.map((n) => [n.id, { x: W / 2 + n.x * s, y: H / 2 + n.z * s * tilt }]));
  return (
    <svg className="stage__placeholder" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={model.summary}>
      <defs>
        <radialGradient id="ph-core">
          <stop offset="0" stopColor="#ffd2b5" />
          <stop offset="0.3" stopColor="#ff7438" />
          <stop offset="1" stopColor="#ff7438" stopOpacity="0" />
        </radialGradient>
      </defs>
      {[1.7, 2.5, 3.3].map((r) => (
        <ellipse
          key={r}
          cx={W / 2}
          cy={H / 2}
          rx={r * s}
          ry={r * s * tilt}
          fill="none"
          stroke="rgba(239,231,218,0.14)"
          strokeDasharray="3 4"
        />
      ))}
      {model.links.map(([a, b]) => {
        const p = pos.get(a);
        const q = pos.get(b);
        return p && q ? <line key={`${a}-${b}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="rgba(255,116,56,0.3)" /> : null;
      })}
      <circle cx={W / 2} cy={H / 2} r="46" fill="url(#ph-core)" />
      {model.nodes.map((n) => {
        const p = pos.get(n.id);
        if (!p) return null;
        return (
          <circle
            key={n.id}
            cx={p.x}
            cy={p.y}
            r={4.5 + n.ratio * 3}
            fill={n.ratio > 0 ? '#f3ead9' : 'none'}
            fillOpacity={0.3 + n.ratio * 0.7}
            stroke="#efe7da"
            strokeOpacity={n.ratio > 0 ? 0 : 0.4}
          />
        );
      })}
    </svg>
  );
}

class WebGLBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function ConstellationView({
  model,
  reducedMotion,
  levelUps = [],
  starfield = false,
}: {
  model: ConstellationModel;
  reducedMotion: boolean;
  levelUps?: string[];
  starfield?: boolean;
}) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Wait for the first paint, then start loading three.js.
    let t = 0;
    const raf = requestAnimationFrame(() => {
      t = window.setTimeout(() => setReady(true), 50);
    });
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, []);

  const placeholder = <ConstellationPlaceholder model={model} />;
  return (
    <div className="stage">
      {ready ? (
        <WebGLBoundary fallback={placeholder}>
          <Suspense fallback={placeholder}>
            <Constellation model={model} reducedMotion={reducedMotion} levelUps={levelUps} starfield={starfield} />
          </Suspense>
        </WebGLBoundary>
      ) : (
        placeholder
      )}
      <span className="stage__core-label" aria-hidden="true">
        {model.roleTitle}
      </span>
    </div>
  );
}
