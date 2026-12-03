// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { CountUp, installPointerFx, Reveal, Words } from '../../src/ui/effects';
import { lazyRoute } from '../../src/ui/lazyRoute';

const media = (matches: (q: string) => boolean) =>
  ((query: string) => ({
    matches: matches(query),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;

beforeEach(() => {
  window.matchMedia = media(() => false);
  delete document.documentElement.dataset.motion;
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('installPointerFx', () => {
  it('does nothing on touch screens', () => {
    const add = vi.spyOn(document, 'addEventListener');
    installPointerFx()();
    expect(add).not.toHaveBeenCalledWith('pointermove', expect.anything(), expect.anything());
  });

  it('writes spotlight and tilt variables once per frame, and resets the old tilt', () => {
    window.matchMedia = media((q) => q.includes('hover'));
    let frame: FrameRequestCallback = () => {};
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => ((frame = cb), 1));
    document.body.innerHTML = '<div class="card tilt" id="a"><span id="in"></span></div><div class="tilt" id="b"></div>';
    const a = document.getElementById('a')!;
    const b = document.getElementById('b')!;
    for (const el of [a, b]) el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 }) as DOMRect;
    const stop = installPointerFx();

    document.getElementById('in')!.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 25, clientY: 75 }));
    frame(0);
    expect(a.style.getPropertyValue('--mx')).toBe('25px');
    expect(a.style.getPropertyValue('--my')).toBe('75px');
    expect(a.style.getPropertyValue('--ry')).toBe('-1.50deg');

    b.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 50, clientY: 50 }));
    frame(0);
    expect(a.style.getPropertyValue('--rx')).toBe('0deg');
    stop();
  });

  it('skips the tilt when motion is reduced', () => {
    window.matchMedia = media((q) => q.includes('hover'));
    document.documentElement.dataset.motion = 'reduce';
    let frame: FrameRequestCallback = () => {};
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => ((frame = cb), 1));
    document.body.innerHTML = '<div class="tilt" id="t"></div>';
    const t = document.getElementById('t')!;
    const stop = installPointerFx();
    t.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 5, clientY: 5 }));
    frame(0);
    expect(t.style.getPropertyValue('--rx')).toBe('');
    stop();
  });
});

describe('Reveal', () => {
  it('shows content at once when IntersectionObserver is missing', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    delete (window as { IntersectionObserver?: unknown }).IntersectionObserver;
    render(createElement(Reveal, { as: 'section', className: 'x', 'data-testid': 'r', children: 'hi' }));
    expect(screen.getByTestId('r').className).toBe('reveal x is-in');
  });

  it('reveals content the first time it scrolls into view', () => {
    let fire: (entries: { isIntersecting: boolean }[]) => void = () => {};
    const disconnect = vi.fn();
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: typeof fire) {
          fire = cb;
        }
        observe() {}
        disconnect = disconnect;
      },
    );
    render(createElement(Reveal, { 'data-testid': 'r', children: 'hi' }));
    const el = screen.getByTestId('r');
    fire([{ isIntersecting: false }]);
    expect(el.classList.contains('is-in')).toBe(false);
    fire([{ isIntersecting: true }]);
    expect(el.classList.contains('is-in')).toBe(true);
    expect(disconnect).toHaveBeenCalled();
  });
});

describe('CountUp and Words', () => {
  it('animates from the start value to the target', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => (frames.push(cb), frames.length));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    vi.spyOn(performance, 'now').mockReturnValue(0);
    render(createElement(CountUp, { value: 10, from: 0, duration: 100 }));
    expect(document.body.textContent).toBe('0');
    act(() => frames.shift()!(50));
    expect(Number(document.body.textContent)).toBeGreaterThan(0);
    act(() => frames.shift()!(100));
    expect(document.body.textContent).toBe('10');
  });

  it('jumps straight to the value with reduced motion', () => {
    document.documentElement.dataset.motion = 'reduce';
    render(createElement(CountUp, { value: 7, from: 0 }));
    expect(document.body.textContent).toBe('7');
  });

  it('wraps each word but keeps the spaces', () => {
    const { container } = render(createElement(Words, { text: 'Hello  big world' }));
    expect(container.querySelectorAll('span.w')).toHaveLength(3);
    expect(container.textContent).toBe('Hello  big world');
  });
});

describe('lazyRoute', () => {
  const Page = () => createElement('p', null, 'loaded');
  async function resolve(loader: () => Promise<{ default: typeof Page }>) {
    const Lazy = lazyRoute(loader);
    // React.lazy keeps its factory on _payload._result until first render.
    const factory = (Lazy as unknown as { _payload: { _result: () => Promise<unknown> } })._payload._result;
    return factory();
  }

  it('loads the chunk and clears the reload flag', async () => {
    sessionStorage.setItem('careeros:chunk-reload', '1');
    await expect(resolve(async () => ({ default: Page }))).resolves.toEqual({ default: Page });
    expect(sessionStorage.getItem('careeros:chunk-reload')).toBeNull();
  });

  it('reloads once when a chunk is missing after a deploy', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    const pending = resolve(() => Promise.reject(new Error('chunk 404')));
    await new Promise((r) => setTimeout(r, 0));
    expect(reload).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem('careeros:chunk-reload')).toBe('1');
    void pending;
  });

  it('throws instead of reloading again', async () => {
    sessionStorage.setItem('careeros:chunk-reload', '1');
    await expect(resolve(() => Promise.reject(new Error('chunk 404')))).rejects.toThrow('chunk 404');
  });

  it('throws without reloading when storage is blocked', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    await expect(resolve(() => Promise.reject(new Error('chunk 404')))).rejects.toThrow('chunk 404');
  });
});
