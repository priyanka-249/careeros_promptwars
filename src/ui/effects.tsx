// Small interaction effects, kept outside React's render cycle.
//
// - Spotlight: one delegated pointermove listener writes --mx/--my on the card
//   under the pointer (read by .card::before/::after in CSS).
// - Tilt: the same listener writes --rx/--ry on .tilt elements.
// Both are batched to one write per animation frame and skipped on touch.

import { createElement, useEffect, useRef, useState, type ElementType, type ReactNode } from 'react';

const reduced = () => document.documentElement.dataset.motion === 'reduce' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function installPointerFx(): () => void {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return () => {};
  let frame = 0;
  let last: PointerEvent | null = null;
  let tilted: HTMLElement | null = null;

  const apply = () => {
    frame = 0;
    const e = last;
    if (!e) return;
    const target = e.target instanceof Element ? e.target : null;

    const card = target?.closest<HTMLElement>('.card');
    if (card) {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    }

    const tilt = target?.closest<HTMLElement>('.tilt') ?? null;
    if (tilted && tilted !== tilt) {
      tilted.style.setProperty('--rx', '0deg');
      tilted.style.setProperty('--ry', '0deg');
    }
    tilted = tilt;
    if (tilt && !reduced()) {
      const r = tilt.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      tilt.style.setProperty('--rx', `${(-py * 5).toFixed(2)}deg`);
      tilt.style.setProperty('--ry', `${(px * 6).toFixed(2)}deg`);
    }
  };

  const onMove = (e: PointerEvent) => {
    last = e;
    if (!frame) frame = requestAnimationFrame(apply);
  };
  document.addEventListener('pointermove', onMove, { passive: true });
  return () => {
    document.removeEventListener('pointermove', onMove);
    cancelAnimationFrame(frame);
  };
}

/** Fades and lifts its content in the first time it scrolls into view. */
export function Reveal({
  as = 'div',
  className = '',
  children,
  ...rest
}: { as?: ElementType; className?: string; children: ReactNode } & Record<string, unknown>) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) {
      el.classList.add('is-in');
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          el.classList.add('is-in');
          io.disconnect();
        }
      },
      { threshold: 0.2, rootMargin: '0px 0px -40px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return createElement(as, { ref, className: `reveal ${className}`.trim(), ...rest }, children);
}

/** Counts up from the previous value to the new one (instant with reduced motion). */
export function CountUp({ value, from: initial, duration = 900 }: { value: number; from?: number; duration?: number }) {
  const [shown, setShown] = useState(initial ?? value);
  const from = useRef(initial ?? value);

  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (start === value || reduced()) {
      setShown(value);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min((now - t0) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(start + (value - start) * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return <>{shown}</>;
}

/** Splits text into words that fade in one after another (pure CSS animation). */
export function Words({ text, className = 'w' }: { text: string; className?: string }) {
  return (
    <>
      {text.split(/(\s+)/).map((part, i) =>
        /^\s+$/.test(part) ? (
          part
        ) : (
          <span key={i} className={className} style={{ ['--i' as string]: i / 2 }}>
            {part}
          </span>
        ),
      )}
    </>
  );
}
