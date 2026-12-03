// @vitest-environment jsdom
// Screens and app-state behaviour not covered by the end-to-end journeys.
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { DEMO_KEY, DEMO_TODAY_KEY, MODE_KEY, STORAGE_KEY } from '../../src/state/store';
import { AppProvider, boot, seededDemo, useApp } from '../../src/state/AppContext';
import { DEMO_TODAY } from '../../src/data/demo';
import { catalog } from '../../src/data';
import { addDays } from '../../src/core/date';
import { renderApp } from './setup';

const saved = (key = DEMO_KEY) => JSON.parse(localStorage.getItem(key) ?? 'null');

describe('Settings', () => {
  it('turns motion off and saves it', async () => {
    await renderApp('/settings');
    fireEvent.change(screen.getByLabelText('Animation'), { target: { value: 'reduce' } });
    await waitFor(() => expect(document.documentElement.dataset.motion).toBe('reduce'));
    expect(saved().settings.motion).toBe('reduce');
  });

  it('adds and removes an exam date, rejecting past dates', async () => {
    await renderApp('/settings');
    const input = screen.getByLabelText('Exam date');
    const add = screen.getByRole('button', { name: 'Add exam' });

    // Submit the form directly: jsdom's own min-date check would block the click before our check runs.
    fireEvent.change(input, { target: { value: addDays(DEMO_TODAY, -1) } });
    fireEvent.submit(add.closest('form')!);
    expect(screen.getByText('Pick a date from today onwards.')).toBeTruthy();

    const exam = addDays(DEMO_TODAY, 10);
    fireEvent.change(input, { target: { value: exam } });
    fireEvent.click(add);
    await waitFor(() => expect(saved().examDates).toContain(exam));
    expect(screen.getByText(/added\.$/)).toBeTruthy();

    // The demo student already has exams, so remove the one we added by its date.
    const removeButtons = screen.getAllByRole('button', { name: /^Remove exam on/ });
    const count = removeButtons.length;
    for (const b of removeButtons) fireEvent.click(b);
    await waitFor(() => expect(saved().examDates).not.toContain(exam));
    expect(count).toBeGreaterThan(0);
    expect(screen.getByText('No upcoming exams added.')).toBeTruthy();
  });

  it('exports the data as a JSON download', async () => {
    const blobs: Blob[] = [];
    URL.createObjectURL = (b: Blob | MediaSource) => (blobs.push(b as Blob), 'blob:test');
    URL.revokeObjectURL = () => {};
    HTMLAnchorElement.prototype.click = vi.fn();
    await renderApp('/settings');
    fireEvent.click(screen.getByRole('button', { name: 'Download JSON' }));
    expect(blobs[0]!.type).toBe('application/json');
    expect(screen.getByText(/downloaded as a JSON file/)).toBeTruthy();
  });

  it('restarting the demo needs a confirm step and can be cancelled', async () => {
    await renderApp('/settings');
    fireEvent.click(screen.getByRole('button', { name: 'Restart demo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('button', { name: 'Yes, restart' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Restart demo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, restart' }));
    await waitFor(() => expect(screen.getByText('The demo was restarted.')).toBeTruthy());
    expect(localStorage.getItem(DEMO_TODAY_KEY)).toBe(DEMO_TODAY);
  });

  it('"Retake the quiz" opens onboarding', async () => {
    await renderApp('/settings');
    fireEvent.click(screen.getByRole('button', { name: 'Retake the quiz' }));
    await waitFor(() => expect(window.location.pathname).toBe('/start'));
  });
});

describe('Match', () => {
  it('explains a path on request and switching goal re-plans the week', async () => {
    const state = seededDemo();
    await renderApp('/match', state);
    const cards = screen.getAllByRole('article');
    const current = catalog.roles.find((r) => r.id === state.targetRoleId)!.title;
    const other = cards.find(
      (c) =>
        !within(c)
          .getAllByRole('heading')
          .some((h) => h.textContent === current),
    )!;
    const why = within(other).getByRole('button', { name: 'Why this?' });
    fireEvent.click(why);
    expect(why.getAttribute('aria-expanded')).toBe('true');
    await waitFor(() => expect(within(other).getByText(/AI is offline/i)).toBeTruthy());
    fireEvent.click(why);
    expect(why.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(within(other).getByRole('button', { name: /Choose this path/ }));
    await waitFor(() => expect(window.location.pathname).toBe('/home'));
    const after = saved();
    expect(after.targetRoleId).not.toBe(state.targetRoleId);
    expect(after.weeks.at(-1).changes[0]).toMatch(/^New goal:/);
  });
});

describe('Streak heatmap', () => {
  it('moves between days with the arrow keys and captions the focused day', async () => {
    await renderApp('/home');
    const grid = screen.getByRole('group', { name: /Activity over the last 12 weeks/ });
    const cells = within(grid).getAllByRole('button');
    const last = cells.at(-1)!;
    expect(last.tabIndex).toBe(0);
    last.focus();
    fireEvent.keyDown(last, { key: 'ArrowLeft' });
    const prevWeek = cells[cells.length - 8]!;
    expect(document.activeElement).toBe(prevWeek);
    expect(prevWeek.tabIndex).toBe(0);
    fireEvent.keyDown(prevWeek, { key: 'Home' });
    expect(document.activeElement).toBe(cells[0]);
    fireEvent.keyDown(cells[0]!, { key: 'End' });
    expect(document.activeElement).toBe(last);
    fireEvent.keyDown(last, { key: 'a' }); // other keys are ignored
    expect(document.activeElement).toBe(last);
    fireEvent.mouseEnter(cells[3]!);
    expect(document.querySelector('.heatmap-caption')!.textContent).toMatch(/task/);
    fireEvent.mouseLeave(cells[3]!);
    fireEvent.blur(last);
    expect(document.querySelector('.heatmap-caption')!.textContent).toMatch(/in the last 12 weeks/);
  });
});

describe('app state', () => {
  it('useApp outside the provider fails loudly', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    // React rethrows render errors through window 'error'; swallow the expected one to keep output clean.
    const swallow = (e: ErrorEvent) => e.preventDefault();
    window.addEventListener('error', swallow);
    const Probe = () => (useApp(), null);
    expect(() => render(createElement(Probe))).toThrow(/inside <AppProvider>/);
    window.removeEventListener('error', swallow);
  });

  it('"Simulate next week" moves the demo date on by 7 days and opens the check-in', async () => {
    await renderApp('/home');
    fireEvent.click(screen.getByRole('button', { name: 'Simulate next week' }));
    await waitFor(() => expect(localStorage.getItem(DEMO_TODAY_KEY)).toBe(addDays(DEMO_TODAY, 7)));
    await waitFor(() => expect(document.querySelector('dialog[open]')).not.toBeNull());
  });

  it('follows the device reduced-motion setting as it changes', async () => {
    let listener: () => void = () => {};
    let matches = false;
    window.matchMedia = ((query: string) => ({
      get matches() {
        return query.includes('reduced-motion') && matches;
      },
      media: query,
      addEventListener: (_: string, fn: () => void) => (listener = fn),
      removeEventListener() {},
    })) as unknown as typeof window.matchMedia;
    await renderApp('/settings');
    expect(document.documentElement.dataset.motion).toBe('full');
    matches = true;
    act(() => listener());
    expect(document.documentElement.dataset.motion).toBe('reduce');
  });

  describe('boot', () => {
    it('?demo=1 seeds the demo, saves it and strips the flag from the URL', () => {
      window.history.pushState(null, '', '/home?demo=1&x=2#top');
      const b = boot();
      expect(b.demo).toBe(true);
      expect(b.today).toBe(DEMO_TODAY);
      expect(sessionStorage.getItem(MODE_KEY)).toBe('demo');
      expect(saved(DEMO_KEY).profile).not.toBeNull();
      expect(`${window.location.pathname}${window.location.search}${window.location.hash}`).toBe('/home?x=2#top');
    });

    it('resumes a demo at its saved date, ignoring an invalid one', () => {
      sessionStorage.setItem(MODE_KEY, 'demo');
      window.history.pushState(null, '', '/home');
      localStorage.setItem(DEMO_TODAY_KEY, addDays(DEMO_TODAY, 14));
      expect(boot().today).toBe(addDays(DEMO_TODAY, 14));
      localStorage.setItem(DEMO_TODAY_KEY, 'not-a-date');
      const b = boot();
      expect(b.today).toBe(DEMO_TODAY);
      expect(b.state.profile).not.toBeNull(); // nothing saved yet, so it seeds the demo
    });

    it('?demo=0 leaves the demo and loads the real student', () => {
      sessionStorage.setItem(MODE_KEY, 'demo');
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seededDemo()));
      window.history.pushState(null, '', '/?demo=0');
      const b = boot();
      expect(b.demo).toBe(false);
      expect(b.state.profile).not.toBeNull();
      expect(b.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(window.location.search).toBe('');
    });
  });

  it('a provider persists the real student under its own key', async () => {
    const state = seededDemo();
    render(createElement(AppProvider, { initial: { demo: false, state, today: DEMO_TODAY }, children: null }));
    await waitFor(() => expect(saved(STORAGE_KEY)?.profile?.name).toBe(state.profile!.name));
    expect(localStorage.getItem(DEMO_KEY)).toBeNull();
  });
});
