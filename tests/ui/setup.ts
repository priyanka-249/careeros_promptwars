// Shared set-up for UI tests (jsdom): browser APIs jsdom lacks, a fixed demo boot, and axe.
import { act, cleanup, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { createElement } from 'react';
import { afterEach, beforeEach, vi } from 'vitest';
import App from '../../src/App';
import { AppProvider, seededDemo } from '../../src/state/AppContext';
import { DEMO_TODAY } from '../../src/data/demo';
import type { AppState } from '../../src/core/types';

class NoopObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

// jsdom has no WebGL, so the 3D view throws on purpose and its error boundary shows the SVG
// fallback. React still reports that expected error on window: keep it out of the test output.
const ignoreExpectedWebGLError = (e: ErrorEvent) => {
  if (/WebGL unavailable/.test(e.message)) e.preventDefault();
};

beforeEach(() => {
  window.addEventListener('error', ignoreExpectedWebGLError);
  vi.stubGlobal('IntersectionObserver', NoopObserver);
  vi.stubGlobal('ResizeObserver', NoopObserver);
  // The AI endpoints are unavailable in tests: every AI text must fall back to the rules.
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new Error('offline'))),
  );
  window.scrollTo = () => {};
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  // jsdom has no WebGL: the constellation must fall back to its static SVG.
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
  // jsdom has no modal <dialog>: give it the open/close behaviour the check-in relies on.
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  window.removeEventListener('error', ignoreExpectedWebGLError);
  cleanup();
  vi.unstubAllGlobals();
});

/** Render the whole app at `path`, booted as the demo student (or a given state). */
export async function renderApp(path: string, state: AppState = seededDemo()) {
  window.history.pushState(null, '', path);
  const view = render(createElement(AppProvider, { initial: { demo: true, state, today: DEMO_TODAY }, children: createElement(App) }));
  // Let lazy routes resolve.
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
  await screen.findByRole('heading', { level: 1 });
  return view;
}

/**
 * Run axe (WCAG 2.0/2.1 A and AA rules) on the rendered page. Colour contrast needs real layout,
 * which jsdom lacks, so it is checked by hand (README) rather than here.
 */
export async function axeViolations(root: Element = document.body): Promise<string[]> {
  const result = await axe.run(root, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] },
    rules: { 'color-contrast': { enabled: false } },
  });
  return result.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`);
}
